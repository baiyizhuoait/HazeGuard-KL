# HazeGuard-KL · 独立 Web 前端 (`website/`)

这是一个**独立于 Streamlit 看板**的静态前端，由 Python 标准库服务端 `src/07_web_preview.py` 驱动。
它不训练模型、不改实验数据，只读冻结产物与实时外部 CAMS 预报。

## 版本

| 版本 | 时间 | 状态 |
|---|---|---|
| v0 | 11 月中 | 7 号的沉浸式页面：开场视频、3D 建筑、时间轴，`assets/07/experience/` 下 600+ 个资源 |
| v1 | 12-02 | 面向公众的极简页 `/simple/`：一屏回答“现在怎么样、要不要改计划” |
| **v2（当前）** | 12-02 晚 | 现有正式版：实时空气 + 交互地图 + 模型验证 + 全马参考 |

v2 是现在唯一在跑的版本：`/` 直接进 v2，v0 的 `activities/`、视频、atlas 等 163 个静态文件已从仓库移除，
v1 的 `/simple/` 也已删除（历史见 `docs/ui_review_2026-12.md`）。

## 怎么跑

```bash
cd website
python src/07_web_preview.py --port 8765
# 打开 http://127.0.0.1:8765            -> 中文
# 打开 http://127.0.0.1:8765/?lang=en   -> English（?view=replay 直接进模型验证）
```

前端主页面位于 `assets/07/experience/`（`index.html`、`styles.css`、`app.js`、`geo-and-fallback.js`，依赖本地 `tiles/`、`labels/` 与 `vendor/leaflet.*`）。

依赖只有三个：`numpy`、`pandas`、`pyarrow`（见 `requirements.txt`）。
仓库锁定的 `pandas 3.0.3 / numpy 2.4.6` 实测可跑；`Dockerfile` 里用的是 7 号当时的
`pandas 2.3.3 / numpy 1.24.3`。

Streamlit 看板仍然可用，两者互不影响：

```bash
streamlit run app.py
```

## 数据从哪里来

前端**不直接读仓库根目录的 `data/` 和 `models/`**，而是读一份冻结快照：

```
assets/07/active_release.json      -> {"commit": "<40 位 sha>"}
assets/07/releases/<sha>/          -> app.py, data/, models/, figures/, ui_release.json
```

`src/07_web_preview.py` 启动时会校验：

- `data/haze_panel_clean.parquet` 的 sha256 与 `data/manifest.json` 一致；
- `data/features_final.parquet` 的 sha256 与 `models/metrics_stage5.json` 的
  `input_sha256.features_final` 一致（特征表与预测必须同一次实验）；
- 区间数组、区间指标、校准文件、M5 预测四者的指纹互相一致；
- 任一不符就拒绝启动，并在页面上给出恢复提示——**不会退回到混用版本**。

当前快照对应 `a954dc05b93642de0f8d96495dfb79a42623c929`，即 2026-11-17 的 main。

### 模型回放与离线演示

- 测试集覆盖 2026-03-14 13:00 至 2026-10-31 17:00（MYT）。首次进入默认定位到吉隆坡 2026-08-12 12:00，预测对应 15:00。验证集单独覆盖 2025-07-25 02:00 至 2026-03-13 06:00。
- 页面优先读取本机接口。首次通过 localhost、127.0.0.1 或 HTTPS 打开并完成缓存后，同一浏览器可使用两个独立回放包，每个包包含 3 个受体的逐小时预测和 26 个节点的同期地图。更换浏览器、端口或清除站点数据后需要重新缓存。实时空气仍需连接服务。
- 若接口和完整备份都不可用，页面会标出仅有的 3 月测试样本及其范围。恢复服务后点击“重新加载完整数据”。验证集不使用测试样本。
- 更新冻结实验后，在 `website/` 下运行 `python src/07_export_replay.py` 导出 `assets/07/experience/replay/{test,val}.json.gz`。同时更新内置快照和 `sw.js` 的缓存版本。页面会检查回放包的实验提交、特征表和面板数据指纹。

## 覆盖范围

| 视图 | 点数 | 数据来源 | 说明 |
|---|---|---|---|
| 实时空气 | **4** | 外部 CAMS 实时预报 | 3 个模型受体（KL City / Port Klang / Sepang）+ 1 个仅提供 CAMS 读数的展示点（Hulu Langat） |
| 模型验证回放 | **26** | 项目冻结产物 | 3 受体 + 10 走廊 + 13 源区，可逐小时看 M5 / M6 / M7 与区间 |
| 全马参考 | **19** | 外部 CAMS 实时预报 | 按需打开，只作对照，不参与建模 |

实时页的四个点都展示外部 CAMS 读数。团队模型只在三个受体上做过训练与评估，
Hulu Langat 仅在实时页展示。模型验证中的另外 23 个格点是上风向输入特征（火点源区、走廊）。
26 个点的空间态势放在"模型验证"里看，那里每个点都有对应的冻结产物。

## 接口

| 路径 | 内容 |
|---|---|
| `/api/bootstrap` | 城市、节点、展示点、默认时刻、阈值、区间版本与指标、版本指纹 |
| `/api/series?node=&split=` | 单节点逐小时曲线（观测、M5/M6/M7 预测、分位数、区间） |
| `/api/snapshot?time=&mode=&rule=` | 某一小时的 26 格点快照（实况或预报） |
| `/api/details` | 主表、LOSO、分季度表与图清单 |
| `/api/live` | Open-Meteo / CAMS 外部预报，`model` 标记该位置是否属于团队模型的受体 |
| `/api/live_wind` | Open-Meteo 10 m 实况风速与风向（供交互地图轻风流线使用） |
| `/api/malaysia` | 全国 19 个代表点的外部实时视图 |

`/api/live` 与 `/api/malaysia` 会访问外网；取不到时降级为 `cached` / `unavailable`，
不会让页面崩掉。缓存写在 `assets/07/runtime/`，该目录已加入 `.gitignore`。

## 两个已知限制

1. `07_web_preview.py` 在 release 不完整时会提示运行 `tools/07_sync_ui_release.py`，
   但那个脚本没有入库；要重建快照只能手工复制，或补写这个工具。
2. 前端对 JSON 做 sha256 校验，**换行符必须保持仓库里的 LF**。Windows 上
   `core.autocrlf=true` 会把 JSON 检出成 CRLF，指纹就对不上（区间会整段消失）。
   仓库已用 `.gitattributes` 把 `*.json`、`*.csv` 标成 `-text` 来避免这个问题。

## 语言与无障碍

页面所有可见文案与 `aria-label` / `title` / `placeholder` / `<option>` 都走同一份词典
（`app.js` 里的 `I18N`），切换语言不需要刷新；`?lang=en` 可直接以英文打开。
地图瓦片统一补 `alt=""` 与 `role="presentation"`，地图时刻与回放播放按钮带 `aria-pressed`，
避免读屏把瓦片文件名或错误的播放状态念出来。
