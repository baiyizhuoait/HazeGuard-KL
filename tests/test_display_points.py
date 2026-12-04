"""Guard the boundary between the modelling registry (NODES) and display-only points.

展示点只服务实时页面，不能混进 26 格点注册表：主表、LOSO、面板契约与报告
同时引用 26 / 3 这两个数字，一旦注册表变动，改的不是一个页面而是一整套结论。
"""
from __future__ import annotations

import importlib.util
import math
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def _load(path: Path, name: str):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


CONFIG = _load(ROOT / "src/config.py", "config_display_guard")
WEBSITE_CONFIG = ROOT / "website/src/config.py"


def haversine_km(a_lat: float, a_lon: float, b_lat: float, b_lon: float) -> float:
    radius = 6371.0
    d_lat = math.radians(b_lat - a_lat)
    d_lon = math.radians(b_lon - a_lon)
    h = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(a_lat)) * math.cos(math.radians(b_lat)) * math.sin(d_lon / 2) ** 2
    )
    return 2 * radius * math.asin(min(1.0, math.sqrt(h)))


def test_registry_stays_at_26_nodes_and_3_receptors():
    assert len(CONFIG.NODES) == 26
    assert len(CONFIG.RECEPTORS) == 3
    assert set(CONFIG.RECEPTORS) == {"KL_City", "Port_Klang", "Sepang"}


def test_display_points_are_not_part_of_the_registry():
    assert CONFIG.DISPLAY_ONLY_POINTS, "展示点列表不应为空"
    assert not set(CONFIG.DISPLAY_ONLY_IDS) & set(CONFIG.NODE_IDS), "展示点不得与 NODES 重名"
    assert all(p["role"] == "display" for p in CONFIG.DISPLAY_ONLY_POINTS), "展示点的 role 必须是 display"
    assert "display" not in {n["role"] for n in CONFIG.NODES}, "NODES 里不应出现 display 角色"


def test_display_points_are_spatially_distinct_from_registry():
    """展示点必须离最近的注册节点足够远，否则只是重复格点（序列会逐位相同）。"""
    for point in CONFIG.DISPLAY_ONLY_POINTS:
        nearest = min(
            haversine_km(point["lat"], point["lon"], node["lat"], node["lon"]) for node in CONFIG.NODES
        )
        assert nearest >= 5.0, f"{point['id']} 距最近注册节点仅 {nearest:.1f} km，属于重复格点"


def test_display_points_fall_inside_peninsular_malaysia():
    for point in CONFIG.DISPLAY_ONLY_POINTS:
        assert 1.0 <= point["lat"] <= 7.0, point["id"]
        assert 99.5 <= point["lon"] <= 104.5, point["id"]


def test_display_points_carry_bilingual_labels():
    for point in CONFIG.DISPLAY_ONLY_POINTS:
        assert point.get("zh") and point.get("en"), f"{point['id']} 缺少中英文名"
        assert point.get("note"), f"{point['id']} 缺少口径说明"


def test_website_config_mirrors_display_points():
    """前端有一份 config 副本；等 7 号同步后，这里保证两边不会各写一套。"""
    if not WEBSITE_CONFIG.exists():
        pytest.skip("website/src/config.py 不存在")
    website = _load(WEBSITE_CONFIG, "config_website_mirror")
    if not hasattr(website, "DISPLAY_ONLY_POINTS"):
        pytest.skip("website/src/config.py 尚未同步 DISPLAY_ONLY_POINTS（7 号任务单第 1 项）")

    def signature(points):
        return {p["id"]: (round(p["lat"], 4), round(p["lon"], 4)) for p in points}

    assert signature(website.DISPLAY_ONLY_POINTS) == signature(CONFIG.DISPLAY_ONLY_POINTS)
