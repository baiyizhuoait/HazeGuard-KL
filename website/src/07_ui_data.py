"""Read-only display contract for Member 7. Never fits or modifies a model."""
from __future__ import annotations

from dataclasses import dataclass, field
import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd

from config import HORIZON_H


class DisplayDataError(ValueError):
    """A saved artifact is missing or cannot safely be displayed."""


def read_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8-sig"))


def digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require_files(models: Path) -> None:
    required = ("ordinal_probs_val_test.npz", "stage5_predictions.npz",
                "cost_thresholds.json", "metrics_stage5.json")
    missing = [str(p) for n in required if not (p := models / n).is_file()]
    if missing:
        raise DisplayDataError("Missing saved display inputs: " + ", ".join(missing)
                               + ". Restore the matching Member 5/6 artifacts from the same "
                               "experiment release. The website does not retrain models.")


@dataclass
class IntervalBundle:
    version: str | None = None
    metrics: dict = field(default_factory=dict)
    arrays: dict = field(default_factory=dict)
    notices: list[str] = field(default_factory=list)
    source: str = ""


def resolve_intervals(models: Path, identities: dict | None = None) -> IntervalBundle:
    """Select array, calibration and coverage metadata as one verified version.

    Incomplete/corrupt candidates are reported. A complete fixed-width fallback is
    allowed, but its own coverage is used. Raw tree spread is never labelled calibrated.
    """
    notices = []
    for version, suffix in (("adaptive", "adaptive"), ("fixed", "calibrated")):
        array_path = models / f"stage5_intervals_{suffix}.npz"
        metrics_path = models / f"metrics_stage5_interval_{suffix}.json"
        calibration_path = models / ("interval_calibration_adaptive.json" if version == "adaptive"
                                     else "interval_calibration.json")
        files = (array_path, metrics_path, calibration_path)
        if not all(p.is_file() for p in files):
            notices.append(f"{version}: missing " + ", ".join(p.name for p in files if not p.is_file()))
            continue
        try:
            metrics, calibration = read_json(metrics_path), read_json(calibration_path)
            if metrics.get("intervals_sha256") != digest(array_path):
                raise DisplayDataError("interval array fingerprint disagrees with coverage metadata")
            if metrics.get("calibration_sha256") != digest(calibration_path):
                raise DisplayDataError("calibration fingerprint disagrees with coverage metadata")
            pred_path = models / "stage5_predictions.npz"
            prediction_key = "predictions_sha256" if version == "adaptive" else "saved_predictions_sha256"
            if calibration.get(prediction_key) != digest(pred_path):
                raise DisplayDataError("intervals belong to different saved M5 predictions")
            for split in ("val", "test"):
                block = metrics[split]
                summary = block["overall"] if version == "adaptive" else block["calibrated"]
                if not 0 <= float(summary["PICP"]) <= 1 or float(summary["MPIW"]) < 0:
                    raise DisplayDataError("invalid coverage statistics")
                for node in block.get("by_node", {}).values():
                    score = node if version == "adaptive" else node["calibrated"]
                    if not 0 <= float(score["PICP"]) <= 1:
                        raise DisplayDataError("invalid node coverage")
            with np.load(array_path, allow_pickle=False) as saved:
                arrays = {key: saved[key].copy() for key in saved.files}
            for split in ("val", "test"):
                band = arrays[f"interval_{split}"]
                if band.ndim != 2 or band.shape[1] != 3 or not np.isfinite(band).all():
                    raise DisplayDataError("invalid interval array")
                if (band < 0).any() or (np.diff(band, axis=1) < 0).any():
                    raise DisplayDataError("unordered or negative interval bounds")
                if identities is not None:
                    for key in ("station_id", "ts"):
                        if not np.array_equal(arrays[f"{key}_{split}"], identities[f"{key}_{split}"]):
                            raise DisplayDataError(f"{split}: interval row identities differ")
                if len(band) != metrics[split]["overall" if version == "adaptive" else "calibrated"]["n_samples"]:
                    raise DisplayDataError("interval row count differs from coverage metadata")
            return IntervalBundle(version, metrics, arrays, notices, metrics_path.name)
        except (KeyError, ValueError, OSError, TypeError) as exc:
            notices.append(f"{version}: rejected ({exc})")
    return IntervalBundle(notices=notices)


def interval_description(bundle: IntervalBundle) -> tuple[str, str] | None:
    if not bundle.version:
        return None
    record = bundle.metrics
    key = "overall" if bundle.version == "adaptive" else "calibrated"
    val, test = record["val"][key], record["test"][key]
    nodes = {name: (score if bundle.version == "adaptive" else score["calibrated"])
             for name, score in record["test"].get("by_node", {}).items()}
    worst = min(nodes, key=lambda name: nodes[name]["PICP"]) if nodes else None
    target = float(record["nominal_coverage"])
    label = f"{target:.0%} target-coverage interval ({bundle.version}, validation-calibrated)"
    note = (f"{bundle.version.capitalize()} interval: target {target:.0%}; validation coverage "
            f"{val['PICP']:.1%}; historical test coverage {test['PICP']:.1%}, "
            f"mean width {test['MPIW']:.1f} µg/m³")
    if worst:
        note += f"; lowest node {worst.replace('_', ' ')} {nodes[worst]['PICP']:.1%}"
    note += f". Future coverage is not guaranteed. Source: models/{bundle.source}."
    return label, note


def load_cached_predictions(models: Path) -> pd.DataFrame:
    require_files(models)
    metrics = read_json(models / "metrics_stage5.json")
    for name in ("stage5_predictions.npz", "ordinal_probs_val_test.npz"):
        if metrics.get("artifacts", {}).get(name) != digest(models / name):
            raise DisplayDataError(f"{name}: saved predictions do not match Member 5's metrics. "
                                   "Restore the complete matching experiment release.")
    tau = np.asarray(read_json(models / "cost_thresholds.json")["thresholds"], dtype=float)
    if tau.shape != (3,) or not np.isfinite(tau).all() or ((tau < 0) | (tau > 1)).any():
        raise DisplayDataError("Invalid frozen M7 thresholds")
    frames = []
    with np.load(models / "ordinal_probs_val_test.npz", allow_pickle=False) as p, \
            np.load(models / "stage5_predictions.npz", allow_pickle=False) as m:
        identities = {k: p[k].copy() for k in p.files if k.startswith(("station_id_", "ts_"))}
        for split in ("val", "test"):
            proba, quant = p[f"proba_{split}"], m[f"quantiles_{split}"]
            n = len(proba)
            if proba.shape != (n, 4) or quant.shape != (n, 3):
                raise DisplayDataError(f"{split}: prediction shapes differ")
            if not np.isfinite(proba).all() or not np.allclose(proba.sum(axis=1), 1):
                raise DisplayDataError(f"{split}: invalid saved probabilities")
            if not np.array_equal(proba.argmax(axis=1), m[f"pred_m6_{split}"]):
                raise DisplayDataError(f"{split}: saved M5/M6 row alignment differs")
            q = np.column_stack((proba[:, 1:].sum(axis=1), proba[:, 2:].sum(axis=1), proba[:, 3]))
            passes = np.logical_and.accumulate(q >= tau, axis=1)
            data = {"split": split, "station_id": p[f"station_id_{split}"].astype(str),
                    "timestamp": pd.to_datetime(p[f"ts_{split}"]), "y_true": p[f"y_{split}"].astype(int),
                    "reg": m[f"reg_{split}"], "q05": quant[:, 0], "q50": quant[:, 1], "q95": quant[:, 2],
                    "pred_m7": passes.sum(axis=1)}
            data.update({f"p{k}": proba[:, k] for k in range(4)})
            for name in ("m5_fixed", "m5_tuned", "m6"):
                values = m[f"pred_{name}_{split}"]
                if values.shape != (n,):
                    raise DisplayDataError(f"{split}: level row count differs")
                data[f"pred_{name}"] = values.astype(int)
            frames.append(pd.DataFrame(data))
    out = pd.concat(frames, ignore_index=True)
    if out.duplicated(["station_id", "timestamp"]).any():
        raise DisplayDataError("Duplicate saved prediction identities")
    out["valid_time"] = out["timestamp"] + pd.Timedelta(hours=HORIZON_H)
    bundle = resolve_intervals(models, identities)
    if bundle.version:
        intervals = []
        for split in ("val", "test"):
            band = bundle.arrays[f"interval_{split}"]
            intervals.append(pd.DataFrame({"station_id": bundle.arrays[f"station_id_{split}"].astype(str),
                "timestamp": pd.to_datetime(bundle.arrays[f"ts_{split}"]),
                "cal_lo": band[:, 0], "cal_mid": band[:, 1], "cal_hi": band[:, 2]}))
        out = out.merge(pd.concat(intervals), on=["station_id", "timestamp"], how="left", validate="one_to_one")
    out.attrs["interval_version"] = bundle.version
    out.attrs["interval_notices"] = bundle.notices
    return out


def validate_feature_table(root: Path) -> None:
    path = root / "data/features_final.parquet"
    if not path.is_file():
        raise DisplayDataError("Missing data/features_final.parquet. Restore the table paired with saved predictions.")
    expected = read_json(root / "models/metrics_stage5.json")["input_sha256"]["features_final"]
    if digest(path) != expected:
        raise DisplayDataError("The feature table and saved predictions belong to different experiments. "
                               "Keep the frozen historical release together, or obtain the complete QC "
                               "prediction/interval/metric release from members 4–6. Do not mix versions.")
