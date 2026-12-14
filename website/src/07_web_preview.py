"""Member 7 immersive UI. Run: python src/07_web_preview.py --port 8765.

Reads frozen experiments; latest external CAMS is cached separately. Never fits a model.
The original Streamlit charts remain available with: streamlit run app.py.
"""
from __future__ import annotations

import argparse
import ast
from datetime import datetime, timezone
from functools import lru_cache
import importlib
import json
import mimetypes

# 主屏应用需要的两种类型：Windows 注册表里通常没有 .webmanifest，
# 缺了会被当成 octet-stream，浏览器就装不上。
mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("text/javascript", ".js")
from pathlib import Path
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import threading
import urllib.parse
from urllib.parse import parse_qs, urlparse
import urllib.request

import numpy as np
import pandas as pd

from config import DISPLAY_ONLY_IDS, DISPLAY_ONLY_POINTS, HORIZON_H, LEVEL_THRESHOLDS, NODES

C = importlib.import_module("07_ui_data")
ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "assets/07/experience"
ACTIVE_RELEASE = ROOT / "assets/07/active_release.json"

def release_root():
    if not ACTIVE_RELEASE.is_file(): return ROOT
    commit = C.read_json(ACTIVE_RELEASE)["commit"]
    if not re.fullmatch(r"[0-9a-f]{40}", commit): raise C.DisplayDataError("Invalid UI release identifier")
    path = ROOT / "assets/07/releases" / commit
    if not (path / "ui_release.json").is_file(): raise C.DisplayDataError("UI release is incomplete; rerun tools/07_sync_ui_release.py")
    return path
RULES = {"M5_val_tuned": "pred_m5_tuned", "M5_fixed": "pred_m5_fixed",
         "M6": "pred_m6", "M7": "pred_m7"}
VIDEOS = {"KL_City": "HazeGuard_intro.mp4", "Port_Klang": "HazeGuard_portklang.mp4", "Sepang": "sepang.mp4.mp4"}


def clean(value):
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, np.ndarray)):
        return [clean(v) for v in value]
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        return float(value) if np.isfinite(value) else None
    if isinstance(value, (pd.Timestamp, np.datetime64)):
        return str(pd.Timestamp(value).isoformat())
    return value


class DisplayStore:
    def __init__(self, root=ROOT):
        self.root = Path(root)
        C.validate_feature_table(self.root)
        self.frame = C.load_cached_predictions(self.root / "models")
        obs = pd.read_parquet(self.root / "data/features_final.parquet",
                             columns=["station_id", "timestamp", "pm2_5", "target_pm25_3h"])
        obs["station_id"] = obs["station_id"].astype(str)
        self.frame = self.frame.merge(obs, on=["station_id", "timestamp"], validate="one_to_one")
        # Protect the historical map as well as the receptor feature table.
        manifest = C.read_json(self.root / "data/manifest.json")
        expected_panel = manifest.get("sha256") or manifest.get("panel_sha256")
        panel_path = self.root / "data/haze_panel_clean.parquet"
        if not panel_path.is_file():
            raise C.DisplayDataError("Missing data/haze_panel_clean.parquet. Restore the frozen panel.")
        actual_panel = C.digest(panel_path)
        if expected_panel and expected_panel != actual_panel:
            raise C.DisplayDataError("Historical map panel fingerprint differs from its manifest.")
        self.panel = pd.read_parquet(panel_path, columns=["station_id", "timestamp", "pm2_5",
                                   "wind_speed_ms", "wind_direction_10m"])
        self.panel["station_id"] = self.panel["station_id"].astype(str)
        self.panel = self.panel.set_index("timestamp").sort_index()
        self.interval = C.resolve_intervals(self.root / "models")
        self.feature_hash = C.digest(self.root / "data/features_final.parquet")
        self.panel_hash = actual_panel
        # Keep the original project's advice, rather than inventing medical rules.
        self.advice = {}
        for statement in ast.parse((self.root / "app.py").read_text(encoding="utf-8-sig")).body:
            if isinstance(statement, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "AUDIENCE_ADVICE" for t in statement.targets):
                self.advice = ast.literal_eval(statement.value)

    def boot(self):
        cities = [dict(n, video=f"/media/{n['id']}" if (ROOT / VIDEOS[n["id"]]).is_file() else None)
                  for n in NODES if n["role"] == "receptor"]
        test = self.frame[self.frame["split"] == "test"]
        # A complete, neutral initial replay hour; no test-score model selection.
        times = test.groupby("timestamp")["station_id"].nunique()
        usable = times[times == 3].index
        desired = pd.Timestamp("2026-07-15 10:00:00")
        default_time = usable[np.argmin(abs(usable - desired))]
        return {"cities": cities, "nodes": NODES, "displayPoints": DISPLAY_ONLY_POINTS,
                "defaultTime": str(default_time.isoformat()),
                "horizon": HORIZON_H, "thresholds": LEVEL_THRESHOLDS, "rules": list(RULES),
                "interval": {"version": self.interval.version, "metrics": self.interval.metrics,
                             "notices": self.interval.notices, "source": self.interval.source},
                "version": {"featureHash": self.feature_hash, "panelHash": self.panel_hash,
                            "label": "QC-refit historical experiment · v1" if self.root != ROOT else "Frozen historical experiment · v1",
                            "commit": C.read_json(self.root / "ui_release.json").get("commit") if (self.root / "ui_release.json").exists() else None,
                            "predictionRows": len(self.frame),
                            "periodStart": str(self.panel.index.min().isoformat()), "periodEnd": str(self.panel.index.max().isoformat()),
                            "note": "M5: QC refit; M6: pre-QC model reused; M7: QC validation thresholds rescored; M8: archived pre-QC v2 control." if self.root != ROOT else "Matching frozen local experiment."},
                "advice": self.advice, "timezone": "Asia/Kuala_Lumpur"}

    @lru_cache(maxsize=24)
    def series(self, node, split):
        if node not in VIDEOS or split not in ("val", "test"):
            raise ValueError("Unsupported receptor or split")
        f = self.frame[(self.frame.station_id == node) & (self.frame.split == split)].sort_values("timestamp")
        fields = ["timestamp", "valid_time", "pm2_5", "reg", "pred_m5_tuned", "pred_m5_fixed", "pred_m6", "pred_m7",
                  "q05", "q50", "q95", "cal_lo", "cal_mid", "cal_hi", "p0", "p1", "p2", "p3", "y_true", "target_pm25_3h"]
        fields = [k for k in fields if k in f]
        return {"fields": fields, "rows": f[fields].values.tolist()}

    @lru_cache(maxsize=128)
    def snapshot(self, time, mode, rule):
        if rule not in RULES or mode not in ("current", "forecast"):
            raise ValueError("Unsupported display mode")
        when = pd.Timestamp(time)
        records = []
        if when in self.panel.index:
            current = self.panel.loc[[when]].set_index("station_id")
        else:
            current = pd.DataFrame()
        for node in NODES:
            item = {"id": node["id"], "lat": node["lat"], "lon": node["lon"], "role": node["role"],
                    "pm": None, "level": None, "windSpeed": None, "windDirection": None}
            if len(current) and node["id"] in current.index:
                r = current.loc[node["id"]]
                item.update(pm=r.pm2_5, windSpeed=r.wind_speed_ms, windDirection=r.wind_direction_10m)
                if pd.notna(r.pm2_5):
                    item["level"] = int(np.searchsorted(LEVEL_THRESHOLDS, r.pm2_5, side="right"))
            if mode == "forecast":
                f = self.frame[(self.frame.station_id == node["id"]) & (self.frame.timestamp == when)]
                item["pm"], item["level"] = None, None
                if len(f):
                    item.update(pm=float(f.iloc[0]["reg"]), level=int(f.iloc[0][RULES[rule]]))
            records.append(item)
        return records

    def details(self):
        models = self.root / "models"
        names = ["all_models_benchmark.csv", "loso_results.csv", "seasonal_metrics.csv"]
        tables = {}
        for name in names:
            if (models / name).is_file():
                tables[name] = pd.read_csv(models / name, encoding="utf-8-sig").to_dict("records")
        figures = [p.name for p in (self.root / "figures").glob("*.png")]
        return {"tables": tables, "figures": figures}


# Representative locations for the external nationwide view (state/territory seats).
NATIONAL_POINTS = [
    ("Perlis · Kangar",6.44,100.20), ("Kedah · Alor Setar",6.12,100.37),
    ("Penang · George Town",5.42,100.33), ("Perak · Ipoh",4.60,101.09),
    ("Selangor · Shah Alam",3.07,101.52), ("Kuala Lumpur",3.14,101.69),
    ("Putrajaya",2.93,101.69), ("Negeri Sembilan · Seremban",2.73,101.94),
    ("Melaka",2.19,102.25), ("Johor · Johor Bahru",1.49,103.74),
    ("Pahang · Kuantan",3.81,103.33), ("Terengganu · Kuala Terengganu",5.33,103.14),
    ("Kelantan · Kota Bharu",6.13,102.24), ("Sarawak · Kuching",1.55,110.35),
    ("Sabah · Kota Kinabalu",5.98,116.07), ("Labuan · Victoria",5.28,115.24),
    ("Sarawak · Miri",4.40,113.99), ("Sabah · Sandakan",5.84,118.12),
    ("Sabah · Tawau",4.25,117.89)
]

class LiveWind:
    """Lightweight external 10m wind vectors for Greater KL streamlines, cached under assets/07/runtime."""

    def __init__(self, cache_path: Path, nodes: list[dict]):
        self.path = Path(cache_path)
        self.nodes = [n for n in nodes if n.get("role") in ("receptor", "corridor")][:10]
        self.lock = threading.Lock()
        self.cache = None
        self.last_attempt = None
        try:
            saved = json.loads(self.path.read_text(encoding="utf-8"))
            if isinstance(saved, dict) and isinstance(saved.get("vectors"), list):
                self.cache = saved
        except (OSError, ValueError, TypeError):
            pass

    def fetch(self):
        params = {
            "latitude": ",".join(str(n["lat"]) for n in self.nodes),
            "longitude": ",".join(str(n["lon"]) for n in self.nodes),
            "current": "wind_speed_10m,wind_direction_10m",
            "wind_speed_unit": "ms",
            "timezone": "Asia/Kuala_Lumpur",
        }
        req = urllib.request.Request(
            "https://api.open-meteo.com/v1/forecast?" + urllib.parse.urlencode(params),
            headers={"User-Agent": "HazeGuard-KL educational preview"},
        )
        with urllib.request.urlopen(req, timeout=10) as response:
            payload = json.loads(response.read(1_000_000))
        if not isinstance(payload, list):
            payload = [payload]
        vectors = []
        for node, blk in zip(self.nodes, payload):
            cur = blk.get("current", {}) if isinstance(blk, dict) else {}
            vectors.append({
                "id": node["id"],
                "lat": node["lat"],
                "lon": node["lon"],
                "windSpeed": cur.get("wind_speed_10m"),
                "windDirection": cur.get("wind_direction_10m"),
            })
        return vectors

    def snapshot(self, force: bool = False):
        now = datetime.now(timezone.utc)
        due = not self.cache or (now - datetime.fromisoformat(self.cache["retrievedAt"])).total_seconds() >= 1800
        cooldown = self.last_attempt is not None and (now - self.last_attempt).total_seconds() < 60
        if (due or force) and not cooldown:
            with self.lock:
                now = datetime.now(timezone.utc)
                if self.last_attempt is None or (now - self.last_attempt).total_seconds() >= 60:
                    self.last_attempt = now
                    try:
                        vectors = self.fetch()
                        saved = {"retrievedAt": now.isoformat(), "vectors": vectors}
                        self.path.parent.mkdir(parents=True, exist_ok=True)
                        tmp = self.path.with_suffix(".tmp")
                        tmp.write_text(json.dumps(saved, allow_nan=False), encoding="utf-8")
                        tmp.replace(self.path)
                        self.cache = saved
                    except Exception:
                        pass
        return self.cache or {"retrievedAt": None, "vectors": []}


class Handler(SimpleHTTPRequestHandler):
    store = None
    startup_error = None
    live = None
    wind = None

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB), **kwargs)

    def log_message(self, fmt, *args):
        if args and str(args[0]).startswith(("GET /api/", "GET /tiles/", "GET /labels/")):
            return
        super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        super().end_headers()

    def json_response(self, value, status=200):
        body = json.dumps(clean(value), ensure_ascii=False, allow_nan=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def serve_file(self, file: Path, ranges=False):
        if not file.is_file():
            self.send_error(404, "Optional asset unavailable")
            return
        size = file.stat().st_size
        start, end = 0, size - 1
        value = self.headers.get("Range") if ranges else None
        if value:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", value)
            if not match:
                self.send_error(416)
                return
            if match[1]:
                start = int(match[1]); end = min(int(match[2]), end) if match[2] else end
            elif match[2]:
                start = max(0, size - int(match[2]))
            if start > end or start >= size:
                self.send_response(416); self.send_header("Content-Range", f"bytes */{size}"); self.end_headers(); return
        self.send_response(206 if value else 200)
        self.send_header("Content-Type", mimetypes.guess_type(file.name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(end - start + 1))
        if ranges:
            self.send_header("Accept-Ranges", "bytes")
        if value:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        try:
            with file.open("rb") as f:
                f.seek(start); remaining = end - start + 1
                while remaining:
                    chunk = f.read(min(262144, remaining))
                    if not chunk: break
                    self.wfile.write(chunk); remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def do_GET(self):
        parsed = urlparse(self.path)
        path, q = parsed.path, parse_qs(parsed.query)
        get = lambda key, default: q.get(key, [default])[0]
        if path.startswith("/api/"):
            if path == "/api/malaysia":
                return self.json_response(self.national.snapshot(force=get("refresh", "0") == "1"))
            if path == "/api/live":
                snapshot = self.live.snapshot(force=get("refresh", "0") == "1")
                for region in snapshot["regions"]:
                    region["model"] = region["id"] not in DISPLAY_ONLY_IDS
                return self.json_response(snapshot)
            if path == "/api/live_wind":
                return self.json_response(self.wind.snapshot(force=get("refresh", "0") == "1") if self.wind else {"retrievedAt": None, "vectors": []})
            if self.startup_error:
                return self.json_response({"error": self.startup_error, "recovery": "Restore a matching local data/model release. No model is retrained."}, 503)
            try:
                if path == "/api/bootstrap": return self.json_response(self.store.boot())
                if path == "/api/series": return self.json_response(self.store.series(get("node", "KL_City"), get("split", "test")))
                if path == "/api/snapshot": return self.json_response(self.store.snapshot(get("time", ""), get("mode", "current"), get("rule", "M5_val_tuned")))
                if path == "/api/details": return self.json_response(self.store.details())
                return self.json_response({"error": "Unknown endpoint"}, 404)
            except (ValueError, KeyError, OSError) as exc:
                return self.json_response({"error": str(exc)}, 400)
        if path.startswith("/media/"):
            node = path.removeprefix("/media/")
            if node not in VIDEOS: return self.send_error(404)
            return self.serve_file(ROOT / VIDEOS[node], ranges=True)
        if path.startswith("/figures/"):
            name = path.removeprefix("/figures/")
            if Path(name).name != name or not name.endswith(".png"): return self.send_error(404)
            return self.serve_file(self.store.root / "figures" / name if self.store else ROOT / "figures" / name)
        return super().do_GET()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--host", default="127.0.0.1")
    args = parser.parse_args()
    try:
        Handler.store = DisplayStore(release_root())
    except (C.DisplayDataError, KeyError, OSError, ValueError) as exc:
        Handler.startup_error = str(exc)
        print(f"Display inputs unavailable: {exc}", flush=True)
    national_nodes = [dict(id=name,lat=lat,lon=lon) for name,lat,lon in NATIONAL_POINTS]
    Handler.national = importlib.import_module("07_live_air").LiveAir(
        ROOT / "assets/07/runtime/national_cams.json", national_nodes, LEVEL_THRESHOLDS, all_points=True)
    Handler.live = importlib.import_module("07_live_air").LiveAir(
        ROOT / "assets/07/runtime/latest_cams.json", NODES + DISPLAY_ONLY_POINTS, LEVEL_THRESHOLDS)
    Handler.wind = LiveWind(ROOT / "assets/07/runtime/latest_wind.json", NODES)
    print(f"HazeGuard-KL preview: http://{args.host}:{args.port}", flush=True)
    # 地图瓦片首屏会并发拉 20+ 个请求，库默认的 listen backlog 只有 5，
    # 在手机上会成片拒连（浏览器里表现为 502 / 灰块）。放到 128。
    ThreadingHTTPServer.request_queue_size = 128
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
