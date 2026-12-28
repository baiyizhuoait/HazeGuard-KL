"""Export the checked replay inputs for offline use. Run from website/ after a release change."""
import gzip
import importlib
import json

import pandas as pd

preview = importlib.import_module("07_web_preview")


def archive(store, split):
    series = {city: preview.clean(store.series(city, split)) for city in preview.VIDEOS}
    times = sorted({row[0] for data in series.values() for row in data["rows"]})
    nodes = [{key: node[key] for key in ("id", "lat", "lon", "role")} for node in preview.NODES]
    # Keep each timestamp and node ID explicit when ordering the panel. A missing
    # reading must stay null, never be filled from a neighbouring hour or station.
    order = pd.MultiIndex.from_product([pd.to_datetime(times), [n["id"] for n in nodes]])
    panel = store.panel.set_index("station_id", append=True).reindex(order)
    values = panel[["pm2_5", "wind_speed_ms", "wind_direction_10m"]].to_numpy()
    frames = values.reshape(len(times), len(nodes), 3)
    snapshots = {ts: preview.clean(frame.tolist()) for ts, frame in zip(times, frames)}
    return {"version": store.boot()["version"], "split": split, "series": series,
            "nodes": nodes, "snapshots": snapshots}


def main():
    store = preview.DisplayStore(preview.release_root())
    folder = preview.WEB / "replay"
    folder.mkdir(exist_ok=True)
    for split in ("test", "val"):
        data = archive(store, split)
        raw = json.dumps(data, allow_nan=False, separators=(",", ":")).encode("utf-8")
        out = folder / f"{split}.json.gz"
        out.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
        print(f"{out.name}: {len(data['snapshots'])} hours, {len(data['nodes'])} nodes, {out.stat().st_size} bytes")


if __name__ == "__main__":
    main()
