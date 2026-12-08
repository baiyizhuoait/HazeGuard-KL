import importlib
from datetime import datetime
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest


sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
LiveAir = importlib.import_module("07_live_air").LiveAir


class LiveAirAvailabilityTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.cache_path = Path(temp.name) / "cache.json"
        self.now = datetime.fromisoformat("2026-12-08T10:00:00+08:00")
        self.nodes = [
            {"id": "KL_City", "role": "receptor", "lat": 3.107, "lon": 101.726},
            {"id": "Port_Klang", "role": "receptor", "lat": 3, "lon": 101.392},
        ]

    def live(self, records):
        payload = [
            {
                "latitude": node["lat"],
                "longitude": node["lon"],
                "utc_offset_seconds": 28800,
                "hourly_units": {"pm2_5": "µg/m³"},
                "hourly": {"time": [t for t, _ in rows], "pm2_5": [pm for _, pm in rows]},
            }
            for node, rows in zip(self.nodes, records)
        ]
        return LiveAir(self.cache_path, self.nodes, [15, 35, 55], fetcher=lambda: payload, clock=lambda: self.now)

    def test_sparse_batch_keeps_other_locations_and_true_zero(self):
        air = self.live([
            [("2026-12-08T10:00", 0), ("2026-12-08T11:00", 8), ("2026-12-08T19:00", 39)],
            [],
        ])
        result = air.snapshot()
        self.assertEqual(result["status"], "fresh")
        self.assertEqual(result["referenceTime"], "2026-12-08T10:00:00+08:00")
        kl, port = result["regions"]
        self.assertEqual((kl["current"], kl["currentLevel"], kl["forecast"]), (0, 0, None))
        self.assertEqual([h["pm"] for h in kl["hours"]], [0, 8, 39])
        self.assertIsNone(port["current"])
        self.assertEqual(port["hours"], [])
        self.assertTrue(self.cache_path.is_file())

    def test_batch_without_any_current_window_hours_is_rejected(self):
        air = self.live([[("2026-12-07T10:00", 7)], [("2026-12-07T13:00", 9)]])
        self.assertEqual(air.snapshot()["status"], "unavailable")
        self.assertFalse(self.cache_path.is_file())


if __name__ == "__main__":
    unittest.main()
