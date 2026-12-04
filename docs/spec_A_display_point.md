# 任务单：实时页增加一个“仅读数”展示点（Hulu Langat）

**给 7 号** · 2026-12-04 · 1 号拟

> 一句话背景：实时页现在只有 3 个受体站点，雪州其实还有 1 个独立格点（Hulu Langat）。
> 我们只把它当**展示点**加上去，不参与建模——模型仍然只预测那 3 个受体。
> 你不需要了解方案编号，照第 3 节的清单改就行。
**工时**：2–3 小时 · **风险**：低（不碰模型、不碰报告数字）

---

## 1 背景与目标

实时页现在只有 3 个受体站点。雪州 16 个候选点里，12 个与现有节点序列完全相同
（r=1.000、MAD=0.00，属于重复格点），只有 **Hulu Langat** 是谷内独立格点
（与 KL_City r=0.85、MAD≈23 µg/m³，距 KL 约 10 km、距 Sepang 约 32 km）。

目标：实时页多这一个点，并**明确标注它只有 CAMS 读数、没有模型预测**。
模型范围不变，仍是 3 个受体。

## 2 硬边界（违反会连带改掉论文数字）

1. **`NODES` 不许动**：仍是 26 个节点、3 个受体。展示点放在 `DISPLAY_ONLY_POINTS` 里，
   `role` 必须是 `display`。
2. 已加护栏测试，合并前必须绿：

   ```bash
   pytest tests/test_display_points.py tests/test_stage2_eda26.py -q
   ```

3. 报告、主表、LOSO、区间一律不改。对外口径：**展示 4 个点，模型评估 3 个点**。

## 3 改动清单

### 3.1 `website/src/config.py`

在 `NODES` 之后同步一份展示点（不要引用根目录 `src/config.py`，服务端的 `sys.path` 只到 `website/`）：

```python
DISPLAY_ONLY_POINTS = [
    dict(id="Hulu_Langat", lat=3.114, lon=101.815, region="KL", role="display",
         zh="乌鲁冷岳", en="Hulu Langat",
         note="Selangor, south-east of the valley; CAMS reading only, no model prediction"),
]
DISPLAY_ONLY_IDS = [p["id"] for p in DISPLAY_ONLY_POINTS]
```

同步完成后 `tests/test_display_points.py::test_website_config_mirrors_display_points` 会自动生效
（现在它是 skip）。

### 3.2 `website/src/07_live_air.py`

`LiveAir.__init__` 里的过滤条件目前是：

```python
self.nodes = list(nodes) if all_points else [n for n in nodes if n["role"] == "receptor"]
```

改成同时接受 `display`：

```python
if all_points:
    self.nodes = list(nodes)
else:
    self.nodes = [n for n in nodes if n["role"] in ("receptor", "display")]
```

### 3.3 `website/src/07_web_preview.py`

- 构造 `LiveAir` 时传入 `NODES + DISPLAY_ONLY_POINTS`（约 347 行）。
- `/api/live` 的每条 region 增加 `"model": n["role"] != "display"`，前端据此画空心点。
- `/api/bootstrap` 增加 `"displayPoints": DISPLAY_ONLY_POINTS`，供地图初始化与图例使用。

### 3.4 `assets/07/experience/app.js`

`AREAS` 加第 4 条：

```js
{ id: 'Hulu_Langat', zh: '乌鲁冷岳', en: 'Hulu Langat',
  subZh: '雪州东南 · 仅读数', subEn: 'SE Selangor · reading only',
  lat: 3.114, lon: 101.815, model: false,
  aliases: ['hulu langat', '乌鲁冷岳', '加影东', 'semenyih'] },
```

`AREAS` 在文件里被引用 **13 次**，逐条过一遍，重点这几处：

| 位置 | 现在 | 要改成 |
|---|---|---|
| `fitBounds`（约 694 行） | 用全部 AREAS 定视野 | 只用 `model !== false` 的点定视野，否则地图被北移缩小 |
| 区域卡渲染（约 734 行） | 三张卡 | 第 4 张加“仅读数”小标签，视觉弱化（虚线边/空心点） |
| fallback 地图（约 860 行） | AREAS 画点 | 展示点画空心圆 |
| 搜索（约 897 行起） | 按 alias 命中 | 同样命中，但结果里标“仅读数” |
| 最近点（约 938 行） | 遍历 AREAS 取最近 | 跳过 `model === false`，否则定位会落到没有预测的点上 |
| live 取数（约 1033 行） | `AREAS.map(lat).join(',')` | 保持全量（含展示点），后端已支持 |

### 3.5 文案与无障碍

- 中英双语，走现有 `I18N`，不要在 HTML 里写死中文。
- 展示点的卡片、地图 popup、`aria-label` 都要带“仅 CAMS 读数 / CAMS reading only”。
- 图例增加一行说明：实心 = 有模型预测，空心 = 仅读数。

### 3.6 `website/README.md`

“覆盖范围”表：实时空气 3 → 4，并注明“其中 1 个仅 CAMS 读数，无模型预测”。

## 4 验收

```bash
pytest tests/ -q                                   # 全绿（当前 136 + 6）
curl -s localhost:8765/api/live | jq '.regions|length'          # 4
curl -s localhost:8765/api/live | jq '.regions[3].model'        # false
curl -s localhost:8765/api/bootstrap | jq '.displayPoints|length'  # 1
```

- 中英文各截一张图，英文模式不得出现中文；
- 390 宽 `scrollWidth === 390`；
- 控制台无报错，地图 `fitBounds` 后三个受体仍完整可见。

## 5 已知坑

1. `website/src/config.py` 与根目录 `src/config.py` **已经漂移**：
   `panel_rows` 仍是 966,677（根目录已更正为 966,406），
   `receptor_train_eligible_rows` 77,753 vs 77,744。这次改文件时顺手对齐。
2. 地图现在只有 3 个点，加第 4 个后 `fitBounds` 的 padding 要重算，
   否则巴生谷会被压到画面上半部分。
3. 展示点没有 `/api/series` 数据，曲线卡不能让它走“回放”逻辑，否则会出现空图。

## 6 提交

分支 `fix/07-display-point`，提交信息：

```
feat(07): 实时页增加 Hulu Langat 仅读数点

- 新增 DISPLAY_ONLY_POINTS，NODES 保持 26/3 不变
- /api/live 与 bootstrap 带 model 标记
- 地图与区域卡区分“有预测 / 仅读数”
```
