(() => {
  'use strict';

  const FB = window.HG_FALLBACK || {};
  const AREAS = [
    { id: 'KL_City', zh: '吉隆坡', en: 'Kuala Lumpur', subZh: '市区 · 关联 Shah Alam / PJ', subEn: 'City · incl. Shah Alam / PJ', lat: 3.107, lon: 101.726,
      // 往左上让一点，避免和东南侧 Hulu Langat 的气泡挤在一起
      labelAnchor: [104, 60],
      aliases: ['kuala lumpur', 'kl', '吉隆坡', '市中心', 'batu muda', 'petaling jaya', 'pj', 'shah alam', '莎阿南'] },
    { id: 'Port_Klang', zh: '巴生港', en: 'Port Klang', subZh: '港口海岸 · 独立格点', subEn: 'Port & coast · independent grid', lat: 3.000, lon: 101.392,
      aliases: ['port klang', '巴生港', '巴生', 'klang', '港口'] },
    { id: 'Sepang', zh: '雪邦', en: 'Sepang', subZh: '南部 · 关联 Putrajaya / Banting', subEn: 'South · incl. Putrajaya / Banting', lat: 2.828, lon: 101.703,
      aliases: ['sepang', '雪邦', 'putrajaya', '布城', 'banting', '万津'] },
    { id: 'Hulu_Langat', zh: '乌鲁冷岳', en: 'Hulu Langat', subZh: '雪州东南 · 仅读数', subEn: 'SE Selangor · reading only',
      lat: 3.114, lon: 101.815, model: false, aliases: ['hulu langat', '乌鲁冷岳', '加影东', 'semenyih'] },
  ];
  const DEMO_ISSUE_TIME = '2026-08-12T12:00:00';
  const OFFLINE_REPLAY = [
    { city: 'KL_City', split: 'test', start: '2026-03-15T05:00:00', end: '2026-03-19T04:00:00' },
    { city: 'Port_Klang', split: 'test', start: '2026-03-15T05:00:00', end: '2026-03-19T04:00:00' },
    { city: 'Sepang', split: 'test', start: '2026-03-15T05:00:00', end: '2026-03-19T04:00:00' },
  ];

  const LEVELS = {
    zh: ['低风险', '中等', '高风险', '极高危'],
    en: ['Low', 'Moderate', 'High', 'Very high'],
  };
  const LEVEL_HEX = ['#2c8a66', '#b97d19', '#c96228', '#be3b3e'];
  const MISSING_HEX = '#64748b';
  const HOUR_MS = 3600000;
  const LEVEL_GLOWS = [
    'rgba(44, 138, 102, 0.32)',
    'rgba(185, 125, 25, 0.34)',
    'rgba(201, 98, 40, 0.36)',
    'rgba(190, 59, 62, 0.38)',
  ];

  const DEFAULT_ADVICE = {
    zh: {
      0: ['可正常户外活动。', '可正常户外活动。'],
      1: ['可正常户外活动。', '减少长时间或高强度户外运动，多休息。'],
      2: ['减少长时间或高强度户外运动，关闭门窗。', '避免长时间或高强度户外运动，改为室内活动。'],
      3: ['避免户外运动；必须外出时佩戴贴合的 N95 口罩。', '留在室内并关闭门窗；出现不适及时就医。'],
    },
    en: {
      0: ['Normal outdoor activity.', 'Normal outdoor activity.'],
      1: ['Normal outdoor activity.', 'Cut down long or heavy outdoor exertion. Take more breaks.'],
      2: ['Cut down long or heavy outdoor exertion. Keep windows closed.', 'Avoid long or heavy outdoor exertion. Move activities indoors.'],
      3: ['Avoid outdoor exertion. Wear a well-fitted N95 if you must go out.', 'Stay indoors with windows closed. Seek medical advice if symptoms appear.'],
    },
  };

  const PERSONAS = [
    { id: 'general', zh: '一般成人', en: 'Adults', offset: 0, kind: 'general',
      whyZh: '健康成人对短时波动耐受较好，重点关注峰值是否影响室外计划。',
      whyEn: 'Healthy adults tolerate short swings; focus on whether peaks disrupt outdoor plans.' },
    { id: 'sensitive', zh: '老幼孕', en: 'Children / 65+ / Pregnant', offset: 0, kind: 'sensitive',
      whyZh: '儿童气道仍在发育，老人与孕妇心肺储备较低，同浓度下风险更高。',
      whyEn: 'Developing lungs or lower cardiopulmonary reserve carry higher risk at the same concentration.' },
    { id: 'condition', zh: '哮喘·心肺', en: 'Asthma / Heart-Lung', offset: 1, kind: 'sensitive',
      whyZh: '敏感人群气道反应阈值更低，本视图自动按高一级风险提前提示。',
      whyEn: 'Lower airway threshold means symptoms appear earlier; guidance shifts one band stricter.' },
    { id: 'outdoor', zh: '户外工作', en: 'Outdoor Workers', offset: 0, kind: 'general', extra: true,
      whyZh: '持续数小时累计吸入量远高于短时通勤，时长控制与分段休息最关键。',
      whyEn: 'Cumulative multi-hour exposure outweighs brief commutes; pacing and indoor breaks matter.' },
  ];

  const I18N = {
    zh: {
      skip: '跳到主要内容',
      liveHeading: '大吉隆坡实时空气质量与三小时预报',
      viewsLabel: '主要视图',
      motionToggle: '切换背景粒子动效',
      refreshLabel: '检查更新',
      themeToggle: '切换浅色 / 深色',
      toolbarLabel: '搜索地点与出发时间',
      searchAria: '搜索支持的地点',
      searchPlaceholder: '搜索地点：吉隆坡、巴生港、雪邦、乌鲁冷岳…',
      locateAria: '定位我',
      departureAria: '选择计划出发时段',
      regionLabel: '选择监测区域',
      personaLabel: '分人群建议',
      mapTimeLabel: '地图时刻模式',
      zoomIn: '放大地图',
      zoomOut: '缩小地图',
      mapAria: '大吉隆坡实时空气与风场地图',
      scrubAria: '逐小时查看未来 24 小时',
      trustLabel: '数据口径与模型准确度',
      closeLabel: '关闭',
      rpMapSub: '苏门答腊 / 加里曼丹火点源区 → 半岛走廊 → 巴生谷受体',
      windLeg: '↗ 10m 风吹向',
      rpDateAria: '选择历史日期',
      rpHourAria: '选择小时',
      rpPrevAria: '上一小时',
      rpPlayAria: '播放回放',
      rpPauseAria: '暂停回放',
      rpNextAria: '下一小时',
      benchTabsLabel: '评估表切换',
      noticeTitle: '提示',
      cmpDestKL: '吉隆坡 KL City',
      cmpDestPK: '巴生港 Port Klang',
      cmpDestSep: '雪邦 Sepang',
      nodeKL: 'KL City·吉隆坡',
      nodePK: 'Port Klang·巴生港',
      nodeSep: 'Sepang·雪邦',
      ruleM5Tuned: 'M5·验证集调优切点 (默认)',
      ruleM5Fixed: 'M5·固定阈值 (15/35/55)',
      ruleM6: 'M6·有序随机森林',
      ruleM7: 'M7·代价敏感阈值 (高召回)',
      splitTest: 'Test · 2026',
      splitVal: 'Validation · 2025–26',
      navLive: '实时空气',
      navReplay: '模型验证',
      loadingLabel: '按 Enter 键或点击下方按钮进入',
      loadingRefresh: '正在刷新最新 CAMS 实况与预报…',
      skipVeil: '立即进入',
      openMalaysiaRef: '查看全马参考 ↗',
      openMalaysiaTrust: '查看全马 19 站点 CAMS 参考 ↗',
      retry: '重试',
      officialShort: 'APIMS 官网 ↗',
      locateLabel: '定位',
      clearPin: '清除定位标记',
      departureLabel: '计划出发',
      dep0: '当前小时 (Now)',
      dep3: '3 小时后 (+3h)',
      dep6: '6 小时后 (+6h)',
      dep12: '12 小时后 (+12h)',
      dep18: '18 小时后 (+18h)',
      boundsChip: '口径说明',
      compareTitle: '跨区出行对比',
      compareBtn: '对比目的地',
      destLabel: '目的地',
      mapNow: '出发时刻',
      mapPlus3: '+3h 预测',
      mapScrub: '随曲线',
      mapFit: '区域总览',
      modelReceptor: '团队模型受体',
      readingOnly: '仅 CAMS 读数',
      displayModelNote: '团队模型仅预测吉隆坡、巴生港和雪邦。',
      displayCurveTitle: '未来 24 小时 CAMS PM2.5 走势',
      liveReadingUnavailable: '该地点在所选时段暂无 CAMS 读数',
      noData: '暂无数据',
      noForecast: '暂无预报',
      compareUnavailable: '出发地和目的地在同一时刻均有预报时才显示浓度差。',
      replayLoading: '正在加载回放…',
      savedTest: '本机备份 · 完整测试集',
      savedVal: '本机备份 · 完整验证集',
      retryReplay: '重新加载完整数据',
      offlineTest: '离线测试集样本',
      offlineValUnavailable: '离线状态下无验证集回放',
      replayUnavailable: '当前选择暂无回放数据',
      snapshotUnavailable: '该时刻无地图快照',
      snapshotLoading: '正在加载地图快照…',
      replayIssue: '发布时刻 PM2.5',
      replayForecast: 'M5 +3h 预测',
      benchmarkVersions: 'M5 为 QC 重训结果。M6 使用历史模型。M7 基于历史 M6 概率，在 QC 验证集上评估阈值。M8 为历史对照。',
      huluLangat: '乌鲁冷岳',
      curveTitle: '未来 24 小时 PM2.5 走势',
      curveHint: '拖动下方滑块或划过曲线查看逐小时读数，绿色阴影带标出最佳 3h 窗口',
      kpiPeak: '24h 峰值',
      kpiMean: '24h 均值',
      kpiOver: '≥35 高危',
      trustGridK: '空间尺度与来源',
      trustApiK: '与马来西亚官方 API 差异',
      trustApiV: '实时逐小时 vs 24h 均值',
      trustApiP: '本页按当前小时 PM2.5（15/35/55）定档；环境局 <a href="https://eqms.doe.gov.my/APIMS/main" target="_blank" rel="noopener">APIMS ↗</a> 采用 6 项污染物 24h 滑动均值最差值，两者口径不同。',
      trustModelK: '本项目 M5 模型测试基准',
      myTitle: '马来西亚全境 · 区域空气概览',
      mySub: '按州及联邦直辖区着色（取该区 CAMS 19 个代表点位当前小时均值）；小组 3 小时短临模型覆盖吉隆坡、巴生港与雪邦。',
      myWest: '马来半岛 (Peninsular Malaysia)',
      myEast: '东马 (Sabah · Sarawak · Labuan)',
      myListTitle: '全马 19 个代表点位实时 CAMS 读数',
      replayTitle: '历史回放与机器学习模型验证',
      replaySub: '回溯 2025–2026 验证与测试集上的 3 小时预测、90% 自适应校准区间、26 节点上风向传输与全模型评估。',
      exportCsv: '导出 72h CSV ↗',
      ctrlCity: '目标站点',
      ctrlSplit: '数据集',
      ctrlRule: '决策规则',
      ctrlDate: '日期 & 时刻 (MYT)',
      ctrlStep: '逐小时回放',
      rpPrev: '◀ 上一小时',
      rpPlay: '▶ 播放',
      rpNext: '下一小时 ▶',
      rpIntervalLbl: '90% 自适应区间',
      rpScenariosTest: '历史典型案例 · 完整测试集',
      rpScenariosVal: '历史典型案例 · 完整验证集',
      rpScenariosOffline: '历史典型案例 · 离线测试集样本',
      rpScenariosHint: '案例不受上方所选日期限制。点击卡片可跳转到对应日期和时刻。',
      rpProbTitle: 'M6 有序概率分布 (L0 / L1 / L2 / L3)',
      rpRevealBtn: '揭示 +3h 实际 CAMS 结果',
      rpMapTitle: '26 节点跨境传输态势图',
      rpShowAllNodes: '显示 23 个上风向节点',
      rpMapHint: '点击或悬停节点查看实况浓度与风速；点击 3 个 KL 受体可切换站点。',
      benchTitle: '模型评估、泛化验证与诊断图表',
      benchSub: '统一由 src/utils_metrics.py 评估的冻结测试集基准、26 节点 LOSO 与季风分层结果。',
      tabBench: 'M1–M8 主表',
      tabLoso: '26 节点 LOSO',
      tabSeasonal: '季风分季节',
      tabFigures: '诊断图表',
      boundsModalTitle: '数据来源、网格尺度与边界说明',
      boundsP1: '<strong>1. 模式网格而非楼下传感器：</strong>所有实时与历史数值均来自 Open-Meteo / Copernicus CAMS 全球大气成分模式（0.4° 约 45 km 原生网格）。它反映区域大气传输趋势，不代表街道级地面监测站读数。',
      boundsP2: '<strong>2. 为什么和官方 APIMS 对不上：</strong>马来西亚环境局 (DOE APIMS) 对 6 种污染物计算 24 小时滑动平均并取最差项定级（0–500）；本系统针对跨境烟霾突增设计，直接对逐小时 PM2.5 按 15 / 35 / 55 µg/m³ 划分 L0–L3。',
      boundsP3: '<strong>3. 08:00 与 20:00 接缝效应：</strong>CAMS 每日 00Z/12Z 起报一次，本地时间 08:00 与 20:00 存在模式起报切换跳变（KL 实测约 3.22 倍于其他时段），已纳入系统局限说明。',
      boundsP4: '<strong>4. 实时预报与 M5 模型边界：</strong>「实时空气」展示外部 CAMS 最新预报与风场；「模型验证」展示团队训练冻结的 M5/M6/M7 随机森林与有序模型历史测试表现（90% 校准区间在测试集上实际覆盖 88.1%）。',
    },
    en: {
      skip: 'Skip to main content',
      liveHeading: 'Greater KL live air quality and 3-hour forecast',
      viewsLabel: 'Primary views',
      motionToggle: 'Toggle ambient motion',
      refreshLabel: 'Check for updates',
      themeToggle: 'Switch light or dark theme',
      toolbarLabel: 'Search place and departure time',
      searchAria: 'Search supported places',
      searchPlaceholder: 'Search place: KL, Port Klang, Sepang, Hulu Langat…',
      locateAria: 'Locate me',
      departureAria: 'Choose planned departure window',
      regionLabel: 'Choose a monitoring area',
      personaLabel: 'Advice by group',
      mapTimeLabel: 'Map time mode',
      zoomIn: 'Zoom in',
      zoomOut: 'Zoom out',
      mapAria: 'Greater KL live air and wind map',
      scrubAria: 'Scrub the next 24 hours hour by hour',
      trustLabel: 'Data scope and model accuracy',
      closeLabel: 'Close',
      rpMapSub: 'Sumatra / Kalimantan hotspot sources → peninsula corridor → Klang Valley receptors',
      windLeg: '↗ 10 m wind toward',
      rpDateAria: 'Choose a historical date',
      rpHourAria: 'Choose an hour',
      rpPrevAria: 'Previous hour',
      rpPlayAria: 'Play replay',
      rpPauseAria: 'Pause replay',
      rpNextAria: 'Next hour',
      benchTabsLabel: 'Switch evaluation table',
      noticeTitle: 'Notice',
      cmpDestKL: 'Kuala Lumpur (KL City)',
      cmpDestPK: 'Port Klang',
      cmpDestSep: 'Sepang',
      nodeKL: 'KL City',
      nodePK: 'Port Klang',
      nodeSep: 'Sepang',
      ruleM5Tuned: 'M5 · validation-tuned cutoffs (default)',
      ruleM5Fixed: 'M5 · fixed thresholds (15/35/55)',
      ruleM6: 'M6 · ordinal random forest',
      ruleM7: 'M7 · cost-sensitive cutoffs (high recall)',
      splitTest: 'Test · 2026',
      splitVal: 'Validation · 2025–26',
      navLive: 'Live Air',
      navReplay: 'Model Replay',
      loadingLabel: 'Press Enter or click below to start',
      loadingRefresh: 'Refreshing latest CAMS forecast…',
      skipVeil: 'Enter now',
      openMalaysiaRef: 'Malaysia overview ↗',
      openMalaysiaTrust: 'View 19-site Malaysia CAMS reference ↗',
      retry: 'Retry',
      officialShort: 'Official APIMS ↗',
      locateLabel: 'Locate',
      clearPin: 'Clear pin',
      departureLabel: 'Departure',
      dep0: 'Current hour (Now)',
      dep3: 'In 3 hours (+3h)',
      dep6: 'In 6 hours (+6h)',
      dep12: 'In 12 hours (+12h)',
      dep18: 'In 18 hours (+18h)',
      boundsChip: 'Grid & limits',
      compareTitle: 'Destination comparison',
      compareBtn: 'Compare destination',
      destLabel: 'Destination',
      mapNow: 'Departure',
      mapPlus3: '+3h Forecast',
      mapScrub: 'Sync Curve',
      mapFit: 'Fit All Areas',
      modelReceptor: 'Team model receptor',
      readingOnly: 'CAMS reading only',
      displayModelNote: 'The team model covers KL City, Port Klang, and Sepang.',
      displayCurveTitle: 'Next 24 Hours of CAMS PM2.5',
      liveReadingUnavailable: 'No CAMS reading for this location at the selected time',
      noData: 'No data',
      noForecast: 'No forecast',
      compareUnavailable: 'A difference is shown when both locations have a forecast for the same time.',
      replayLoading: 'Loading replay…',
      savedTest: 'Saved replay · Full test set',
      savedVal: 'Saved replay · Full validation set',
      retryReplay: 'Retry full replay',
      offlineTest: 'Offline test-set sample',
      offlineValUnavailable: 'No validation-set replay available offline',
      replayUnavailable: 'No replay data for this selection',
      snapshotUnavailable: 'No map snapshot for this time',
      snapshotLoading: 'Loading map snapshot…',
      replayIssue: 'PM2.5 at issue time',
      replayForecast: 'M5 +3h forecast',
      benchmarkVersions: 'M5 was retrained on QC data. M6 uses the historical model. M7 uses historical M6 probabilities with thresholds evaluated on the QC validation set. M8 is a historical baseline.',
      huluLangat: 'Hulu Langat',
      curveTitle: 'Next 24-Hour PM2.5 Trajectory',
      curveHint: 'Drag the slider or hover the curve to inspect each hour; shaded band marks the cleanest 3 h window',
      kpiPeak: '24h Peak',
      kpiMean: '24h Mean',
      kpiOver: '≥35 High-Risk',
      trustGridK: 'Grid Scale & Source',
      trustApiK: 'Why it differs from DOE APIMS',
      trustApiV: 'Hourly PM2.5 vs 24h Rolling API',
      trustApiP: 'This app scores hourly PM2.5 (15/35/55 µg/m³); Malaysia <a href="https://eqms.doe.gov.my/APIMS/main" target="_blank" rel="noopener">APIMS ↗</a> uses the worst 24-hour rolling average across 6 pollutants.',
      trustModelK: 'Project M5 Test Benchmark',
      myTitle: 'Malaysia · Regional Air Overview',
      mySub: 'Shaded by mean hourly CAMS PM2.5 across 19 state locations; the team 3h ML model covers KL City, Port Klang, and Sepang.',
      myWest: 'Peninsular Malaysia',
      myEast: 'East Malaysia (Sabah · Sarawak · Labuan)',
      myListTitle: '19 Representative Locations (External CAMS)',
      replayTitle: 'Historical Replay & Model Verification',
      replaySub: 'Inspect saved 2025–2026 validation/test 3-hour forecasts, 90% adaptive intervals, 26-node transport, and full model evaluation.',
      exportCsv: 'Export 72h CSV ↗',
      ctrlCity: 'Receptor',
      ctrlSplit: 'Split',
      ctrlRule: 'Rule',
      ctrlDate: 'Date & Hour (MYT)',
      ctrlStep: 'Step Replay',
      rpPrev: '◀ Prev 1h',
      rpPlay: '▶ Play',
      rpNext: 'Next 1h ▶',
      rpIntervalLbl: '90% Adaptive Interval',
      rpScenariosTest: 'Historical Scenarios — Explore the full test set',
      rpScenariosVal: 'Historical Scenarios — Explore the full validation set',
      rpScenariosOffline: 'Historical Scenarios — Offline test sample',
      rpScenariosHint: 'These examples are independent of the selected date. Choose a card to replay its date and time.',
      rpProbTitle: 'M6 Ordinal Probabilities (L0 / L1 / L2 / L3)',
      rpRevealBtn: 'Reveal +3h CAMS Outcome',
      rpMapTitle: '26-Node Transboundary Transport Map',
      rpShowAllNodes: 'Show 23 upwind context nodes',
      rpMapHint: 'Hover or tap any node for concentration and wind; tap a KL receptor to switch.',
      benchTitle: 'Evaluation Benchmarks & Diagnostic Figures',
      benchSub: 'Frozen test benchmark, 26-node LOSO spatial generalisation, and seasonal breakdown via src/utils_metrics.py.',
      tabBench: 'M1–M8 Main',
      tabLoso: '26-Node LOSO',
      tabSeasonal: 'Monsoon Split',
      tabFigures: 'Figures',
      boundsModalTitle: 'Data Sources, Grid Scale & Methodological Limits',
      boundsP1: '<strong>1. Gridded Model vs Street Sensor:</strong> Values come from Open-Meteo / Copernicus CAMS (~0.4° / 45 km native cell), capturing regional transport rather than roadside monitors.',
      boundsP2: '<strong>2. Difference from Official APIMS:</strong> Malaysia DOE APIMS uses a 0–500 scale from 24h rolling averages across 6 pollutants. HazeGuard-KL evaluates hourly PM2.5 at 15 / 35 / 55 µg/m³ for rapid haze surge detection.',
      boundsP3: '<strong>3. 08:00 & 20:00 Seam Effect:</strong> CAMS updates twice daily (00Z/12Z), creating ~3.22× larger step jumps at 08:00 and 20:00 MYT in KL.',
      boundsP4: '<strong>4. Live CAMS vs Team M5 Model:</strong> Live Air displays external CAMS forecasts and wind; Model Replay evaluates the team’s frozen M5/M6/M7 models (adaptive 90% interval covers 88.1% on test).',
    },
  };

  const state = {
    lang: 'zh',
    theme: 'light',
    motion: true,
    view: 'live',
    area: 'KL_City',
    placeFocus: 'KL_City',
    displayName: null,
    departureOffset: 0,
    compareOpen: false,
    compareDest: 'Port_Klang',
    persona: 'general',
    live: null,
    liveSource: 'api',
    malaysia: null,
    windVectors: [],
    mapTimeMode: 'now',
    userLoc: null,
    boot: FB.boot || null,
    // 历史模型统计来自哪里：'snapshot' 是内置演示数据，'api' 是后端 /api/bootstrap
    bootSource: 'snapshot',
    details: FB.details || null,
    pts: [],
    geom: null,
    cursor: 0,
    pinned: false,
    pinnedIdx: 0,
    leafletMap: null,
    leafletMarkers: null,
    userMarker: null,
    destMarker: null,
    geoLayer: null,
    orbRisk: 'missing',
    veilToken: 0,
    veilRaf: 0,
    // Replay
    rpCity: 'KL_City',
    rpSplit: 'test',
    rpRule: 'M5_val_tuned',
    rpRows: [],
    rpIdx: 0,
    rpSnapshot: null,
    rpSnapshotPending: false,
    rpSource: null,
    rpLastTime: {},
    rpRequest: 0,
    rpFrame: 0,
    rpShowAll: true,
    rpReveal: false,
    rpPlaying: false,
    rpTimer: 0,
    benchTab: 'main',
  };

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const isZh = () => state.lang === 'zh';
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const thresholds = () => (state.boot && state.boot.thresholds) || [15, 35, 55];

  function levelOf(pm) {
    if (pm == null || !Number.isFinite(pm)) return null;
    let lv = 0;
    for (const c of thresholds()) if (pm >= c) lv += 1;
    return lv;
  }

  function levelText(lv) {
    if (lv == null) return '—';
    return `L${lv} · ${LEVELS[state.lang][lv]}`;
  }

  function fmtNum(v, d = 1) {
    return v == null || !Number.isFinite(v) ? '—' : Number(v).toFixed(d);
  }

  function mytTimestamp(time) {
    if (typeof time !== 'string' || !time) return NaN;
    const iso = time.replace(' ', 'T');
    return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+08:00`);
  }

  function sampleLabel(sample, offset) {
    if (sample.lv != null) return fmtNum(sample.pm);
    return I18N[state.lang][offset === 0 ? 'noData' : 'noForecast'];
  }

  function mytParts(isoOrDate) {
    const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
    if (Number.isNaN(d.getTime())) return null;
    const m = new Date(d.getTime() + 8 * 3600000);
    return {
      year: m.getUTCFullYear(), month: m.getUTCMonth(), day: m.getUTCDate(),
      hour: m.getUTCHours(), minute: m.getUTCMinutes(),
    };
  }

  function fmtClock(iso) {
    if (!iso) return '—';
    const p = mytParts(iso);
    if (!p) return String(iso).slice(11, 16) || '—';
    return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  }

  function fmtDateShort(iso) {
    if (!iso) return '—';
    const p = mytParts(iso);
    if (!p) return String(iso).slice(5, 16).replace('T', ' ');
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return isZh()
      ? `${p.month + 1}月${p.day}日 ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`
      : `${p.day} ${months[p.month]} ${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
  }

  function dayTick(d) {
    const p = mytParts(d);
    if (!p) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return isZh() ? `${p.month + 1}/${p.day}` : `${p.day} ${months[p.month]}`;
  }

  function haversineKm(aLat, aLon, bLat, bLon) {
    const R = 6371, rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function adviceFor(lv) {
    const bootAdvice = (state.boot && state.boot.advice) || DEFAULT_ADVICE;
    const bag = bootAdvice[isZh() ? 'zh' : 'en'] || DEFAULT_ADVICE[isZh() ? 'zh' : 'en'];
    const row = lv == null ? null : (bag[String(lv)] || bag[lv]);
    return { general: row ? row[0] : '—', sensitive: row ? row[1] : '—' };
  }

  function regionById(id) {
    return (state.live && state.live.regions || []).find((r) => r.id === id) || null;
  }

  function areaMeta(id) {
    return AREAS.find((a) => a.id === id) || AREAS[0];
  }

  function windowsOf(pts, size = 3) {
    const out = [];
    for (let i = 0; i + size <= pts.length; i += 1) {
      const j = i + size - 1;
      if (!pts.slice(i + 1, j + 1).every((point, k) => point.t - pts[i + k].t === HOUR_MS)) continue;
      let sum = 0;
      for (let k = 0; k < size; k += 1) sum += pts[i + k].v;
      out.push({ i, j, mean: sum / size });
    }
    return out;
  }

  function catmullRomPath(points) {
    if (points.length < 2) return '';
    if (points.length === 2) {
      return `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)} L${points[1].x.toFixed(1)},${points[1].y.toFixed(1)}`;
    }
    let d = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
    const t = 0.22;
    for (let i = 0; i < points.length - 1; i += 1) {
      const p0 = points[Math.max(0, i - 1)], p1 = points[i];
      const p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
      d += ` C${(p1.x + (p2.x - p0.x) * t).toFixed(1)},${(p1.y + (p2.y - p0.y) * t).toFixed(1)} ${(p2.x - (p3.x - p1.x) * t).toFixed(1)},${(p2.y - (p3.y - p1.y) * t).toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  }

  // ------------------------------------------------------------------ 1. ORIGINAL COVER AIR-FIELD MOTION (VEIL + AMBIENT RIBBON)
  const RIBBON_PALETTES = {
    light: {
      missing: ['rgba(100,116,139,.46)', 'rgba(120,132,149,.52)', 'rgba(138,150,167,.56)', 'rgba(75,91,115,.36)'],
      0: ['rgba(20,94,110,.56)', 'rgba(29,127,136,.64)', 'rgba(54,162,172,.70)', 'rgba(24,78,104,.46)'],
      1: ['rgba(162,102,16,.54)', 'rgba(29,127,136,.46)', 'rgba(185,125,25,.62)', 'rgba(34,92,108,.40)'],
      2: ['rgba(186,78,28,.56)', 'rgba(155,96,42,.52)', 'rgba(201,98,40,.64)', 'rgba(42,96,112,.40)'],
      3: ['rgba(178,44,48,.58)', 'rgba(138,54,72,.54)', 'rgba(190,59,62,.66)', 'rgba(52,82,108,.40)'],
    },
    dark: {
      missing: ['rgba(127,146,173,.50)', 'rgba(153,169,190,.58)', 'rgba(178,195,215,.62)', 'rgba(103,124,155,.40)'],
      0: ['rgba(68,204,214,.62)', 'rgba(104,228,232,.70)', 'rgba(172,242,246,.78)', 'rgba(62,164,202,.52)'],
      1: ['rgba(242,180,62,.58)', 'rgba(84,204,210,.50)', 'rgba(251,191,36,.68)', 'rgba(66,156,184,.46)'],
      2: ['rgba(248,136,72,.60)', 'rgba(218,152,92,.54)', 'rgba(251,146,60,.70)', 'rgba(78,150,174,.44)'],
      3: ['rgba(248,96,102,.62)', 'rgba(208,108,128,.56)', 'rgba(252,126,132,.72)', 'rgba(94,134,170,.44)'],
    },
  };

  function createRibbonPoints(count) {
    return Array.from({ length: count }, () => ({
      u: Math.random() * Math.PI * 2,
      v: Math.random() - 0.5,
      z: Math.random(),
      x: 0,
      y: 0,
      initialized: false,
    }));
  }

  function drawRibbonField(ctx, width, height, points, pointer, t, dt, styles, { centered = false } = {}) {
    const mobile = width < 760;
    const cx = width * (centered ? 0.5 : (mobile ? 0.54 : 0.56));
    const cy = height * (centered ? 0.5 : (mobile ? 0.50 : 0.48));
    const rx = width * (centered ? (mobile ? 0.46 : 0.34) : (mobile ? 0.54 : 0.44));
    const ry = height * (centered ? (mobile ? 0.22 : 0.30) : (mobile ? 0.22 : 0.36));
    const tU = t * 0.00009, tF = t * 0.00024, t3 = t * 0.00014, t2 = t * 0.0002;
    const waveX = width * 0.04, waveV = height * 0.14, waveY = height * 0.05;
    const px = pointer.x, py = pointer.y, pdx = pointer.dx * 0.42, pdy = pointer.dy * 0.42;
    const ptrActive = px > -500 && py > -500;
    const ease = 0.058 * dt;

    for (let layer = 0; layer < 4; layer += 1) {
      ctx.fillStyle = styles[layer];
      for (let k = layer; k < points.length; k += 4) {
        const p = points[k];
        const u = p.u + tU;
        const fold = Math.sin(u * 2 + tF);
        const radius = 1 + p.v * 0.32;
        const tx = cx + Math.cos(u) * rx * radius + Math.sin(u * 3 + t3) * waveX;
        const ty = cy + Math.sin(u) * ry * radius + p.v * waveV * fold + Math.cos(u * 2 + t2) * waveY;
        if (!p.initialized) { p.x = tx; p.y = ty; p.initialized = true; }
        let fx = 0, fy = 0;
        if (ptrActive) {
          const dx = p.x - px, dy = p.y - py;
          if (dx > -180 && dx < 180 && dy > -180 && dy < 180) {
            const dist = Math.hypot(dx, dy);
            if (dist < 180) {
              const force = (1 - dist / 180) * dt;
              const inv = 5.2 / Math.max(1, dist);
              fx = (-dy * inv + pdx) * force;
              fy = (dx * inv + pdy) * force;
            }
          }
        }
        p.x += (tx - p.x) * ease + fx;
        p.y += (ty - p.y) * ease + fy;
        const size = centered ? (1.55 + p.z * 2.2) : (1.35 + p.z * 1.9);
        ctx.fillRect(p.x, p.y, size, size);
      }
    }
  }

  let backdropRunning = false;
  const sharedPointer = { x: -999, y: -999, dx: 0, dy: 0 };
  function initFluidBackdrop() {
    const canvas = $('#fluid-bg');
    if (!canvas || !window.requestAnimationFrame || reducedMotion() || backdropRunning) return;
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return;

    backdropRunning = true;
    let w = 0, h = 0, points = [];

    function resize() {
      const nw = Math.max(320, window.innerWidth || canvas.clientWidth || 1280);
      const nh = Math.max(320, window.innerHeight || canvas.clientHeight || 720);
      w = nw; h = nh;
      // DPR=1 on diffuse particle backdrop saves 75% GPU pixel fill on Retina displays
      canvas.width = w;
      canvas.height = h;
      const targetLen = w < 760 ? 2400 : 5200;
      if (!points.length || Math.abs(points.length - targetLen) > 900) {
        points = createRibbonPoints(targetLen);
      }
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', (ev) => {
      sharedPointer.dx = Math.max(-28, Math.min(28, ev.clientX - sharedPointer.x));
      sharedPointer.dy = Math.max(-28, Math.min(28, ev.clientY - sharedPointer.y));
      sharedPointer.x = ev.clientX; sharedPointer.y = ev.clientY;
    }, { passive: true });

    let prev = 0, lastDraw = 0, intervalMs = 32, slowStreak = 0;
    function frame(t) {
      window.requestAnimationFrame(frame);
      const veilActive = !$('#loading-veil')?.hidden;
      if (document.hidden || !state.motion || reducedMotion() || veilActive || t - lastDraw < intervalMs) return;
      const t0 = performance.now();
      const dt = prev ? Math.max(0.4, Math.min(2.6, (t - prev) / 16.67)) : 1.5;
      prev = t; lastDraw = t;
      sharedPointer.dx *= 0.85; sharedPointer.dy *= 0.85;
      ctx.clearRect(0, 0, w, h);
      const bank = state.theme === 'dark' ? RIBBON_PALETTES.dark : RIBBON_PALETTES.light;
      drawRibbonField(ctx, w, h, points, sharedPointer, t, dt, bank[state.orbRisk] || bank[0]);
      const spent = performance.now() - t0;
      if (spent > 24) {
        slowStreak += 1;
        if (slowStreak >= 4) intervalMs = 56;
      } else {
        slowStreak = 0;
      }
    }
    window.requestAnimationFrame(frame);
  }

  function showLoadingVeil(kind = 'boot') {
    const veil = $('#loading-veil');
    const animate = state.motion && !reducedMotion();
    if (!veil || (!animate && kind === 'refresh')) return 0;
    state.veilToken += 1;
    const token = state.veilToken;
    if (state.veilRaf && window.cancelAnimationFrame) window.cancelAnimationFrame(state.veilRaf);

    $('#loading-label').textContent = kind === 'refresh'
      ? (I18N[state.lang].loadingRefresh)
      : (I18N[state.lang].loadingLabel);
    veil.classList.remove('leaving');
    veil.hidden = false;
    if (!animate) return token;

    const canvas = $('#loading-air');
    const ctx = canvas?.getContext?.('2d');
    if (!ctx || !window.requestAnimationFrame) return token;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(320, window.innerWidth || 1280);
    const h = Math.max(320, window.innerHeight || 720);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const points = createRibbonPoints(w < 760 ? 3200 : 7600);
    let prev = 0;

    function frame(t) {
      if (state.veilToken !== token) return;
      const dt = prev ? Math.max(0.3, Math.min(2.2, (t - prev) / 16.67)) : 1;
      prev = t;
      ctx.clearRect(0, 0, w, h);
      const bank = state.theme === 'dark' ? RIBBON_PALETTES.dark : RIBBON_PALETTES.light;
      drawRibbonField(ctx, w, h, points, sharedPointer, t + 900, dt, bank[state.orbRisk] || bank[0], { centered: true });
      state.veilRaf = window.requestAnimationFrame(frame);
    }
    state.veilRaf = window.requestAnimationFrame(frame);
    return token;
  }

  function hideLoadingVeil(token, { immediate = false } = {}) {
    if (token && token !== state.veilToken) return;
    const veil = $('#loading-veil');
    if (!veil || veil.hidden) return;
    const finish = () => {
      if (token && token !== state.veilToken) return;
      veil.hidden = true;
      veil.classList.remove('leaving');
      if (state.veilRaf && window.cancelAnimationFrame) window.cancelAnimationFrame(state.veilRaf);
      state.veilRaf = 0;
    };
    if (immediate || reducedMotion()) { finish(); return; }
    veil.classList.add('leaving');
    setTimeout(finish, 460);
  }

  // ------------------------------------------------------------------ 2. INTERACTIVE GREATER KL MAP
  function getMapHourOffset() {
    if (state.mapTimeMode === 'plus3') return state.departureOffset + 3;
    const point = state.pts[state.cursor];
    if (state.mapTimeMode === 'scrub' && point) {
      return (point.t - mytTimestamp(state.live?.referenceTime)) / HOUR_MS;
    }
    return state.departureOffset;
  }

  function regionValueAtOffset(region, offset, referenceTime = state.live?.referenceTime) {
    const target = mytTimestamp(referenceTime) + offset * HOUR_MS;
    if (!Number.isFinite(target)) return { pm: null, lv: null, time: null };
    const slot = region?.hours?.find((hour) => mytTimestamp(hour.time) === target);
    const pm = Number.isFinite(slot?.pm) ? slot.pm : null;
    return { pm, lv: levelOf(pm), time: new Date(target).toISOString() };
  }

  function regionPoints(region) {
    const points = new Map();
    for (const hour of region?.hours || []) {
      const timestamp = mytTimestamp(hour.time);
      if (Number.isFinite(timestamp) && !points.has(timestamp)) points.set(timestamp, hour.pm);
    }
    return [...points.entries()]
      .filter(([, pm]) => Number.isFinite(pm))
      .sort(([a], [b]) => a - b)
      .map(([timestamp, pm]) => ({ t: new Date(timestamp), v: pm }));
  }

  function initLiveMap() {
    const container = $('#live-leaflet-map');
    if (!window.L || !container) {
      initMapFallback();
      return;
    }

    try {
      const map = window.L.map(container, {
        zoomControl: false, attributionControl: true, minZoom: 8, maxZoom: 13, preferCanvas: true,
        // Scrolling to the audience tabs must scroll the page, not zoom into the cursor.
        scrollWheelZoom: false, doubleClickZoom: 'center', zoomAnimation: false,
      }).setView([2.97, 101.60], 10);

      const tileOptions = {
        minNativeZoom: 9, maxNativeZoom: 11, minZoom: 8, maxZoom: 13,
        // Leaflet reserves Util.emptyImageUrl for cancelled requests and skips tileerror for it.
        errorTileUrl: 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/%3E',
      };
      const tiles = window.L.tileLayer('/tiles/{z}/{x}/{y}.png', {
        ...tileOptions,
        attribution: 'Tiles © Esri, OSM · CAMS 45 km',
      });
      // A missing tile must never replace the entire interactive map. Use the
      // matching part of the bundled overview tile underneath the transparent image.
      tiles.on('tileerror', ({ tile, coords: { x, y, z } }) => {
        if (z <= tileOptions.minNativeZoom) return;
        const scale = 2 ** (z - tileOptions.minNativeZoom);
        const parent = `/tiles/${tileOptions.minNativeZoom}/${Math.floor(x / scale)}/${Math.floor(y / scale)}.png`;
        const size = tiles.getTileSize().x;
        tile.style.background = `url("${parent}") ${-(x % scale) * size}px ${-(y % scale) * size}px / ${size * scale}px no-repeat`;
      });
      tiles.addTo(map);
      window.L.tileLayer('/labels/{z}/{x}/{y}.png', { ...tileOptions, opacity: 0.72 }).addTo(map);

      state.leafletMap = map;
      state.leafletMarkers = window.L.layerGroup().addTo(map);
      fitLeafletBounds(false, areaMeta(state.area));

      // The adjacent advice and comparison panels change the height of this grid row.
      // Keep the current geographic center and zoom, including a manually panned view.
      let lastWidth = container.clientWidth;
      const mapSizeObserver = new ResizeObserver(() => {
        if (container.clientWidth && container.clientHeight) {
          map.invalidateSize({ animate: false, pan: true, debounceMoveend: true });
          // Reframe only on width changes. Switching audience or expanding the
          // comparison panel changes height and must preserve a manually panned view.
          if (lastWidth !== container.clientWidth) {
            const wasCompact = container.classList.contains('compact-pins');
            lastWidth = container.clientWidth;
            fitLeafletBounds(false, areaMeta(state.area));
            if (wasCompact !== container.classList.contains('compact-pins')) paintLiveMap();
          }
        }
      });
      mapSizeObserver.observe(container);
      map.once('unload', () => mapSizeObserver.disconnect());

      fetch('/states.geojson')
        .then((r) => (r.ok ? r.json() : null))
        .then((geo) => {
          if (!geo || !state.leafletMap) return;
          state.geoLayer = window.L.geoJSON(geo, {
            filter: (f) => ['Selangor', 'Kuala Lumpur', 'W.P. Kuala Lumpur', 'Putrajaya', 'W.P. Putrajaya'].includes(f.properties?.state),
            interactive: false,
            style: () => ({ color: '#1d7f88', weight: 1.2, opacity: 0.45, fillOpacity: 0.08, fillColor: '#1d7f88' }),
          }).addTo(map);
          state.geoLayer.bringToBack();
          paintLiveMap();
        }).catch(() => {});

      initWindStreamlines(map);
      paintLiveMap();
    } catch (_) {
      container.hidden = true;
      initMapFallback();
    }
  }

  function mapInsets(container) {
    // The western and eastern labels extend beyond their geographic points.
    const compact = container.clientWidth < 410;
    container.classList.toggle('compact-pins', compact);
    return { left: compact ? 50 : 86, right: compact ? 84 : 154, top: 72, bottom: 46 };
  }

  // Always start at the same midpoint. Limit the bias toward the selected
  // point to keep all four labels inside the map, even after repeated clicks.
  function framedAxis(size, start, end, before, after, focus) {
    const mid = (start + end) / 2;
    const desired = mid + ((focus ?? mid) - mid) * 0.24;
    return Math.max(end + after - size / 2, Math.min(desired, start - before + size / 2));
  }

  function fitLeafletBounds(animate = true, focus = null) {
    const map = state.leafletMap;
    if (!map || !map.getContainer().clientWidth) return;
    map.stop();
    map.invalidateSize({ animate: false, pan: true });
    const size = map.getSize();
    const bounds = window.L.latLngBounds(AREAS.map((a) => [a.lat, a.lon]));
    const { left, right, top, bottom } = mapInsets(map.getContainer());
    const zoom = Math.min(10, map.getBoundsZoom(bounds, false, [left + right, top + bottom]));
    const nw = map.project(bounds.getNorthWest(), zoom);
    const se = map.project(bounds.getSouthEast(), zoom);
    const target = focus && map.project([focus.lat, focus.lon], zoom);
    const center = [
      framedAxis(size.x, nw.x, se.x, left, right, target?.x),
      framedAxis(size.y, nw.y, se.y, top, bottom, target?.y),
    ];
    map.setView(map.unproject(center, zoom), zoom, {
      animate: animate && state.motion && !reducedMotion() && map.getZoom() === zoom, duration: 0.32,
    });
  }

  function liveMapPin(area, offset, compact) {
    const region = regionById(area.id);
    const val = regionValueAtOffset(region, offset);
    const color = LEVEL_HEX[val.lv] ?? MISSING_HEX;
    const glow = LEVEL_GLOWS[val.lv] ?? 'transparent';
    const isSel = state.area === area.id;
    const displayOnly = (region?.model ?? area.model) === false;
    const labelName = (isZh() ? area.zh : area.en).split(' · ')[0];
    const name = displayOnly ? `${labelName} · ${I18N[state.lang].readingOnly}` : labelName;
    const reading = sampleLabel(val, offset);
    const markerLabel = `${name} · ${reading}`;
    // Move the hit target along with the label on narrow screens.
    const anchorX = compact && area.id === 'Port_Klang' ? 38 : 74;
    const iconAnchor = area.labelAnchor || (displayOnly ? [compact ? 54 : 16, 14] : [anchorX, 17]);
    const html = `<span class="hg-map-node ${isSel ? 'selected' : ''} ${displayOnly ? 'reading-only' : ''}" data-map-area="${area.id}" data-level="${val.lv ?? 'missing'}" style="--node-color:${color};--node-glow:${glow}">
      <span class="hg-map-dot"></span><span>${labelName}</span><span class="hg-map-val">${reading}</span></span>`;
    return { color, isSel, displayOnly, markerLabel, iconAnchor, html };
  }

  function paintLiveMap() {
    const offset = getMapHourOffset();
    const activeRegion = regionById(state.area);
    const activeSample = regionValueAtOffset(activeRegion, offset);
    const readout = $('#map-time-readout');
    if (readout) {
      readout.textContent = offset === 0
        ? (isZh() ? `此刻 ${fmtClock(activeSample.time)}` : `Now ${fmtClock(activeSample.time)}`)
        : `+${offset}h · ${fmtClock(activeSample.time)}`;
      if (activeSample.lv == null) readout.textContent += ` · ${sampleLabel(activeSample, offset)}`;
    }

    $$('[data-map-time]').forEach((b) => {
      const on = b.dataset.mapTime === state.mapTimeMode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $$('[data-map-jump]').forEach((b) => b.classList.toggle('active', b.dataset.mapJump === state.placeFocus));

    if (!$('#live-svg-fallback').hidden) renderMapFallback();

    const map = state.leafletMap;
    if (!map || !state.leafletMarkers) return;
    map.closePopup();
    state.leafletMarkers.clearLayers();

    if (state.geoLayer) {
      state.geoLayer.setStyle((f) => {
        const st = f.properties?.state || '';
        const targetArea = st.includes('Kuala Lumpur') ? 'KL_City' : st.includes('Putrajaya') ? 'Sepang' : 'Port_Klang';
        const s = regionValueAtOffset(regionById(targetArea), offset);
        const col = LEVEL_HEX[s.lv] ?? MISSING_HEX;
        return { color: col, weight: 1.2, opacity: 0.45, fillColor: col, fillOpacity: 0.14 };
      });
    }

    const compact = map.getContainer().classList.contains('compact-pins');
    AREAS.forEach((area) => {
      const { color, isSel, displayOnly, markerLabel, iconAnchor, html } = liveMapPin(area, offset, compact);
      if (!displayOnly || isSel) {
        window.L.circle([area.lat, area.lon], {
          radius: isSel ? 12500 : 9000, color, weight: isSel ? 1.5 : 0.8,
          dashArray: displayOnly ? '5 5' : null, fill: !displayOnly,
          opacity: isSel ? 0.55 : 0.25, fillColor: color, fillOpacity: isSel ? 0.18 : 0.08, interactive: false,
        }).addTo(state.leafletMarkers);
      }

      const marker = window.L.marker([area.lat, area.lon], {
        title: markerLabel,
        zIndexOffset: isSel ? 900 : 400,
        icon: window.L.divIcon({ html, className: 'hg-node-wrap', iconSize: null, iconAnchor }),
      }).addTo(state.leafletMarkers);
      marker.getElement()?.setAttribute('aria-label', markerLabel);
      marker.on('click', () => selectPlace(area.id));
    });

    if (state.userMarker) { map.removeLayer(state.userMarker); state.userMarker = null; }
    if (state.userLoc) {
      state.userMarker = window.L.circleMarker([state.userLoc.lat, state.userLoc.lon], {
        radius: 8, color: '#1d7f88', weight: 2.5, fillColor: '#1d7f88', fillOpacity: 0.35,
      }).addTo(map).bindTooltip(isZh() ? '你的位置' : 'Your location');
    }

    if (state.destMarker) { map.removeLayer(state.destMarker); state.destMarker = null; }
    if (state.compareOpen && state.compareDest !== state.area) {
      const d = areaMeta(state.compareDest);
      state.destMarker = window.L.circleMarker([d.lat, d.lon], {
        radius: 22, weight: 2, color: '#1d7f88', fillOpacity: 0.06, dashArray: '4 4', interactive: false,
      }).addTo(map);
    }
  }

  // Gentle coastal mist streamlines over map
  function initWindStreamlines(map) {
    const canvas = $('#live-wind-canvas');
    if (!canvas || reducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 55 }, () => ({
      lat: 2.60 + Math.random() * 0.80, lon: 101.15 + Math.random() * 0.85,
      age: Math.random() * 75, maxAge: 65 + Math.random() * 45, hist: [],
    }));

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * d));
      canvas.height = Math.max(1, Math.round(rect.height * d));
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    new ResizeObserver(resize).observe(canvas.parentElement);
    map.on('movestart zoomstart', () => { for (const p of particles) p.hist.length = 0; });

    function windAt(lat, lon) {
      const vecs = state.windVectors.length ? state.windVectors : [
        { lat: 3.107, lon: 101.726, windSpeed: 2.0, windDirection: 220 },
        { lat: 3.000, lon: 101.392, windSpeed: 2.8, windDirection: 230 },
        { lat: 2.828, lon: 101.703, windSpeed: 2.2, windDirection: 215 },
      ];
      let wSum = 0, uSum = 0, vSum = 0;
      for (const v of vecs) {
        if (!Number.isFinite(v.windDirection) || !Number.isFinite(v.windSpeed)) continue;
        const w = 1 / ((lat - v.lat) ** 2 + (lon - v.lon) ** 2 + 0.01);
        const rad = ((v.windDirection + 180) % 360) * (Math.PI / 180);
        const spd = Math.max(0.7, v.windSpeed);
        uSum += w * Math.sin(rad) * spd; vSum += w * Math.cos(rad) * spd; wSum += w;
      }
      return wSum ? { dLon: (uSum / wSum) * 0.0014, dLat: (vSum / wSum) * 0.0014 } : { dLon: 0.0015, dLat: 0.001 };
    }

    let last = 0;
    function frame(t) {
      requestAnimationFrame(frame);
      if (document.hidden || !state.motion || state.view !== 'live' || t - last < 36) return;
      last = t;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.age += 1;
        if (p.age > p.maxAge) {
          p.lat = 2.65 + Math.random() * 0.72; p.lon = 101.20 + Math.random() * 0.75;
          p.age = 0; p.hist.length = 0;
        }
        const vec = windAt(p.lat, p.lon);
        p.lon += vec.dLon; p.lat += vec.dLat;
        const pt = map.latLngToContainerPoint([p.lat, p.lon]);
        p.hist.push({ x: pt.x, y: pt.y });
        if (p.hist.length > 12) p.hist.shift();

        if (p.hist.length > 2) {
          ctx.beginPath();
          ctx.moveTo(p.hist[0].x, p.hist[0].y);
          for (let i = 1; i < p.hist.length; i += 1) ctx.lineTo(p.hist[i].x, p.hist[i].y);
          ctx.strokeStyle = state.theme === 'dark' ? 'rgba(148, 210, 204, 0.42)' : 'rgba(29, 127, 136, 0.34)';
          ctx.globalAlpha = Math.sin((p.age / p.maxAge) * Math.PI);
          ctx.lineWidth = 1.5; ctx.lineCap = 'round';
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }

  function initMapFallback() {
    const host = $('#live-svg-fallback');
    if (!host) return;
    host.hidden = false;
    $('.map-tool-group').hidden = true;
    new ResizeObserver(renderMapFallback).observe(host);
    renderMapFallback();
  }

  function renderMapFallback() {
    const host = $('#live-svg-fallback');
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const offset = getMapHourOffset();
    const b = FB.mapBounds || { lon0: 94.5, lon1: 115.5, lat0: -4.2, lat1: 7.2, w: 640, h: 360 };
    const points = AREAS.map((area) => ({
      area, x: (area.lon - b.lon0) * b.w / (b.lon1 - b.lon0), y: (b.lat1 - area.lat) * b.h / (b.lat1 - b.lat0),
    }));
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
    const west = Math.min(...xs), east = Math.max(...xs), north = Math.min(...ys), south = Math.max(...ys);
    const focus = points.find((p) => p.area.id === state.area);
    const { left, right, top, bottom } = mapInsets(host);
    const compact = host.classList.contains('compact-pins');
    const scale = Math.min(24, (w - left - right) / (east - west), (h - top - bottom) / (south - north));
    const dx = w / 2 - framedAxis(w, west * scale, east * scale, left, right, focus.x * scale);
    const dy = h / 2 - framedAxis(h, north * scale, south * scale, top, bottom, focus.y * scale);

    // Scale the geography only. HTML labels retain the same font and hit area as Leaflet pins.
    const landCol = state.theme === 'dark' ? '#172832' : '#d8e3de';
    const landStroke = state.theme === 'dark' ? '#2c4755' : '#a8bab2';
    const land = (FB.landPaths || []).map((d) => `<path d="${d}"/>`).join('');
    const circles = [], labels = [];
    for (const { area, x, y } of points) {
      const { color, isSel, displayOnly, markerLabel, iconAnchor, html } = liveMapPin(area, offset, compact);
      const cx = dx + x * scale, cy = dy + y * scale;
      if (!displayOnly || isSel) {
        circles.push(`<circle cx="${cx}" cy="${cy}" r="${scale * (isSel ? 3.4 : 2.5)}" stroke="${color}"
          stroke-opacity="${isSel ? 0.55 : 0.25}" fill="${color}" fill-opacity="${displayOnly ? 0 : isSel ? 0.18 : 0.08}"
          stroke-dasharray="${displayOnly ? '5 5' : 'none'}"/>`);
      }
      labels.push(`<button type="button" class="fb-node" data-fb-area="${area.id}" aria-label="${markerLabel}"
        style="left:${cx - iconAnchor[0]}px;top:${cy - iconAnchor[1]}px">${html}</button>`);
    }
    host.innerHTML = `<svg aria-hidden="true"><g transform="translate(${dx} ${dy}) scale(${scale})"
      fill="${landCol}" stroke="${landStroke}" stroke-width="${1.4 / scale}">${land}</g>${circles.join('')}</svg>${labels.join('')}`;
    host.querySelectorAll('.fb-node').forEach((button) => {
      button.onclick = () => selectPlace(button.dataset.fbArea);
    });
  }

  function selectPlace(placeId) {
    const areaId = AREAS.some((a) => a.id === placeId) ? placeId : 'KL_City';
    state.leafletMap?.closePopup();
    state.placeFocus = areaId;
    state.area = areaId;
    state.displayName = null;
    renderLiveView();
    fitLeafletBounds(true, areaMeta(areaId));
  }

  // ------------------------------------------------------------------ 3. SEARCH & GPS LOCATE
  function performSearch() {
    const q = $('#place-search').value.trim().toLowerCase();
    const box = $('#search-results');
    if (!q) { box.hidden = true; return; }
    const hits = [];
    for (const a of AREAS) {
      const m = a.aliases.find((x) => x.includes(q));
      // 英文模式下不把中文别名回显出来
      if (m) {
        const kind = a.model === false ? I18N[state.lang].readingOnly : (isZh() ? '区域格点' : 'Regional grid');
        hits.push({ id: a.id, label: (!isZh() && /[\u4e00-\u9fff]/.test(m)) ? a.en : m,
          sub: `${isZh() ? a.zh : a.en} · ${kind}` });
      }
    }
    box.hidden = false;
    box.replaceChildren();
    if (!hits.length) {
      const p = document.createElement('p');
      p.textContent = isZh()
        ? '未匹配到已核实区域。支持吉隆坡（含 Batu Muda / PJ / Shah Alam）、巴生港、雪邦（含 Putrajaya / Banting）、乌鲁冷岳。'
        : 'No verified region match. Try Kuala Lumpur, Batu Muda, Shah Alam, Port Klang, Sepang, Putrajaya, or Hulu Langat.';
      box.appendChild(p);
      return;
    }
    for (const h of hits) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `<span>${h.label}</span><small>${h.sub}</small>`;
      btn.onclick = () => {
        box.hidden = true;
        $('#place-search').value = '';
        selectPlace(h.id);
      };
      box.appendChild(btn);
    }
  }

  function locateUser() {
    const notice = $('#geo-notice'), txt = $('#geo-notice-text');
    if (!navigator.geolocation) {
      notice.hidden = false;
      txt.textContent = isZh() ? '当前浏览器不支持定位，请手动选择上方区域。' : 'Geolocation is unsupported in this browser.';
      return;
    }
    const btn = $('#btn-locate');
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition((pos) => {
      btn.disabled = false;
      const { latitude, longitude } = pos.coords;
      state.userLoc = { lat: latitude, lon: longitude };
      let nearest = AREAS[0], bestKm = Infinity;
      for (const a of AREAS) {
        if (a.model === false) continue;
        const km = haversineKm(latitude, longitude, a.lat, a.lon);
        if (km < bestKm) { bestKm = km; nearest = a; }
      }
      notice.hidden = false;
      const myGeoBtn = $('#btn-open-malaysia-geo');
      if (myGeoBtn) myGeoBtn.hidden = bestKm <= 60;
      txt.textContent = bestKm <= 60
        ? (isZh()
          ? `已定位 (${latitude.toFixed(3)}°N, ${longitude.toFixed(3)}°E) · 距最近的 ${nearest.zh} 格点约 ${bestKm.toFixed(1)} km（区域模式非街道级实测）。`
          : `Located (${latitude.toFixed(3)}°N, ${longitude.toFixed(3)}°E) · ~${bestKm.toFixed(1)} km from ${nearest.en} regional cell.`)
        : (isZh()
          ? `你当前位于大吉隆坡支持区域之外（距 ${nearest.zh} ${bestKm.toFixed(0)} km），可手动选择大吉隆坡三区或打开全马参考。`
          : `Your location is outside Greater KL (~${bestKm.toFixed(0)} km from ${nearest.en}). Choose a KL area or view Malaysia reference.`);
      if (bestKm <= 60) selectPlace(nearest.id);
      else paintLiveMap();
    }, (err) => {
      btn.disabled = false;
      notice.hidden = false;
      const myGeoBtn = $('#btn-open-malaysia-geo');
      if (myGeoBtn) myGeoBtn.hidden = true;
      txt.textContent = err.code === 1
        ? (isZh() ? '你取消了定位授权，可继续通过搜索或区域卡片查看数据。' : 'Location permission declined; select an area manually.')
        : (isZh() ? '暂时无法获取定位，请手动选择区域。' : 'Location unavailable; please choose an area manually.');
    }, { enableHighAccuracy: false, timeout: 9000 });
  }

  // ------------------------------------------------------------------ 4. LANGUAGE & THEME
  function syncPlayButton() {
    const b = $('#rp-play');
    if (!b) return;
    b.textContent = state.rpPlaying ? (isZh() ? '⏸ 暂停' : '⏸ Pause') : (isZh() ? '▶ 播放' : '▶ Play');
    b.setAttribute('aria-label', state.rpPlaying
      ? (isZh() ? '暂停回放' : 'Pause replay')
      : (isZh() ? '播放回放' : 'Play replay'));
    b.setAttribute('aria-pressed', String(!!state.rpPlaying));
  }

  function applyLang() {
    document.documentElement.lang = isZh() ? 'zh-Hans' : 'en';
    document.title = isZh() ? 'HazeGuard KL · 大吉隆坡空气风险与 3 小时短临预警' : 'HazeGuard KL · Greater KL Air Quality & 3-Hour Forecast';
    const dict = I18N[state.lang];
    $$('[data-i18n]').forEach((el) => { const k = el.dataset.i18n; if (dict[k]) el.textContent = dict[k]; });
    $$('[data-i18n-html]').forEach((el) => { const k = el.dataset.i18nHtml; if (dict[k]) el.innerHTML = dict[k]; });
    $('#bounds-modal-body').innerHTML = [dict.boundsP1, dict.boundsP2, dict.boundsP3, dict.boundsP4].map((p) => `<p>${p}</p>`).join('');
    $('#btn-lang').textContent = isZh() ? 'EN' : 'ZH';
    $('#place-search').placeholder = dict.searchPlaceholder;
    state.leafletMap?.closePopup();
    $$('[data-i18n-aria]').forEach((el) => { const v = dict[el.dataset.i18nAria]; if (v) el.setAttribute('aria-label', v); });
    $$('[data-i18n-title]').forEach((el) => { const v = dict[el.dataset.i18nTitle]; if (v) el.title = v; });
    $$('[data-i18n-ph]').forEach((el) => { const v = dict[el.dataset.i18nPh]; if (v) el.placeholder = v; });
    $('#btn-motion').title = isZh() ? '切换背景粒子动效' : 'Toggle ambient motion';
    $('#btn-refresh').title = isZh() ? '检查更新' : 'Check for updates';
    $('#btn-theme').title = isZh() ? '切换浅色 / 深色' : 'Switch light / dark theme';
    syncPlayButton();

    AREAS.forEach((a) => {
      const nEl = document.querySelector(`[data-area-name="${a.id}"]`);
      const sEl = document.querySelector(`[data-area-sub="${a.id}"]`);
      if (nEl) nEl.textContent = isZh() ? a.zh : a.en;
      if (sEl) sEl.textContent = isZh() ? a.subZh : a.subEn;
      if (a.model === false) {
        const card = document.querySelector(`.region-card[data-area="${a.id}"]`);
        card?.setAttribute('aria-label', `${isZh() ? a.zh : a.en} · ${dict.readingOnly}`);
      }
    });
    $$('.pill-tab').forEach((btn) => {
      const p = PERSONAS.find((x) => x.id === btn.dataset.persona);
      if (p) btn.textContent = isZh() ? p.zh : p.en;
    });
    const tickLabels = isZh() ? ['现在', '+6 小时', '+12 小时', '+18 小时', '+24 小时'] : ['Now', '+6h', '+12h', '+18h', '+24h'];
    ['#tick-0', '#tick-6', '#tick-12', '#tick-18', '#tick-24'].forEach((s, i) => { const el = $(s); if (el) el.textContent = tickLabels[i]; });
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('hg-redesign-theme', theme); } catch (_) {}
    paintLiveMap();
    if ($('#malaysia-dialog')?.open) renderMalaysiaView();
    if (state.view === 'replay') renderReplayMap();
  }

  function applyMotion(enabled) {
    state.motion = Boolean(enabled) && !reducedMotion();
    document.body.classList.toggle('motion-off', !state.motion);
    const btn = $('#btn-motion');
    if (btn) btn.setAttribute('aria-pressed', String(state.motion));
    try { localStorage.setItem('hg-redesign-motion', state.motion ? 'on' : 'off'); } catch (_) {}
    if (state.motion) initFluidBackdrop();
  }

  // ------------------------------------------------------------------ 5. DATA LOADING
  function mytCurrentHourIso() {
    const d = new Date(Date.now() + 8 * 3600000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}T${String(d.getUTCHours()).padStart(2, '0')}:00:00+08:00`;
  }

  async function fetchDirectOpenMeteo() {
    const lats = AREAS.map((a) => a.lat).join(','), lons = AREAS.map((a) => a.lon).join(',');
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&hourly=pm2_5&past_days=1&forecast_days=3&domains=cams_global&timezone=Asia%2FKuala_Lumpur`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const payload = await res.json();
    if (!Array.isArray(payload) || payload.length !== AREAS.length) {
      throw new Error('Unexpected Open-Meteo region count');
    }
    const refIso = mytCurrentHourIso(), refMs = mytTimestamp(refIso);
    const validIso = new Date(refMs + 3 * HOUR_MS).toISOString();
    const regions = AREAS.map((area, idx) => {
      const blk = payload?.[idx], times = blk?.hourly?.time || [], vals = blk?.hourly?.pm2_5 || [];
      const rows = [];
      for (let i = 0; i < times.length; i += 1) {
        const ms = mytTimestamp(times[i]);
        if (ms >= refMs && ms <= refMs + 24 * HOUR_MS) {
          rows.push({ time: new Date(ms).toISOString(), pm: vals[i] ?? null });
        }
      }
      return { id: area.id, model: area.model !== false, lat: area.lat, lon: area.lon,
        dataLat: blk?.latitude, dataLon: blk?.longitude, hours: rows };
    });
    return { status: 'fresh', source: 'Open-Meteo / CAMS (direct)', retrievedAt: new Date().toISOString(),
      referenceTime: refIso, validTime: validIso, ageSeconds: 0, nativeScaleKm: 45, regions };
  }

  async function loadLive({ force = false } = {}) {
    $('#status-text').textContent = isZh() ? '正在更新…' : 'Updating…';
    // A data refresh owns only its transient overlay, never the welcome screen.
    const veilToken = force ? showLoadingVeil('refresh') : 0;
    const minDelay = veilToken ? new Promise((r) => setTimeout(r, 680)) : Promise.resolve();
    let loaded = false;
    try {
      // 三件事各自独立成败：外部空气断了，本地模型统计仍要能读到。
      // 内置快照只负责首屏，首次加载必须取一次 /api/bootstrap（除非已经取过）。
      const bootTask = state.bootSource === 'api'
        ? Promise.resolve(null)
        : fetch('/api/bootstrap', { cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null);
      const liveTask = fetch('/api/live' + (force ? '?refresh=1' : ''), { cache: 'no-store' })
        .catch(() => null);
      const windTask = fetch('/api/live_wind' + (force ? '?refresh=1' : ''), { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null);

      const [liveRes, bootData, wind] = await Promise.all([liveTask, bootTask, windTask]);
      if (bootData) { state.boot = bootData; state.bootSource = 'api'; }
      if (liveRes && liveRes.ok) {
        const d = await liveRes.json();
        if (d && Array.isArray(d.regions) && d.regions.length > 0) { state.live = d; state.liveSource = 'api'; loaded = true; }
      }
      if (wind?.vectors?.length) state.windVectors = wind.vectors;
    } catch (_) {}

    if (!loaded) {
      try { state.live = await fetchDirectOpenMeteo(); state.liveSource = 'open-meteo'; loaded = true; } catch (_) {}
    }
    if (!loaded && FB.liveFallback) {
      state.live = JSON.parse(JSON.stringify(FB.liveFallback));
      state.live.status = 'cached'; state.liveSource = 'snapshot'; loaded = true;
    }
    // 渲染出错也必须把遮罩关掉，否则手机上就是一片"白屏"，
    // 而真正的原因埋在控制台里没人看得到。
    try {
      renderLiveView();
    } finally {
      await minDelay;
      if (veilToken) hideLoadingVeil(veilToken);
    }
  }

  async function loadMalaysia({ force = false } = {}) {
    try {
      const res = await fetch('/api/malaysia' + (force ? '?refresh=1' : ''), { cache: 'no-store' });
      if (res.ok) {
        const d = await res.json();
        if (d && Array.isArray(d.regions) && d.regions.length > 0) {
          state.malaysia = d;
          renderMalaysiaView();
          return;
        }
      }
    } catch (_) {}
    if (!state.malaysia && FB.malaysiaFallback) {
      state.malaysia = JSON.parse(JSON.stringify(FB.malaysiaFallback));
      state.malaysia.status = 'cached';
    }
    renderMalaysiaView();
  }

  // ------------------------------------------------------------------ 6. RENDER LIVE VIEW
  function renderLiveView() {
    renderStatusAndBanner();
    renderRegionCards();
    renderHeroCard();
    renderCompare();
    renderLiveChart();
    paintLiveMap();
    renderTrustStrip();
    const v = state.windVectors.find((x) => x.id === state.area);
    $('#map-wind-text').textContent = (v && Number.isFinite(v.windSpeed))
      ? (isZh() ? `10m 风速 ${v.windSpeed.toFixed(1)} m/s · CAMS 45 km` : `10m wind ${v.windSpeed.toFixed(1)} m/s · CAMS 45 km`)
      : (isZh() ? '10m 轻风流场 · CAMS 45 km' : '10m wind flow · CAMS 45 km');
  }

  function renderStatusAndBanner() {
    const pill = $('#live-status-pill'), txt = $('#status-text'), banner = $('#live-notice-banner');
    if (!state.live) {
      pill.dataset.status = 'unavailable'; txt.textContent = isZh() ? '暂无数据' : 'Unavailable';
      banner.hidden = false; return;
    }
    const refClock = fmtClock(state.live.referenceTime);
    if (state.liveSource === 'snapshot') {
      pill.dataset.status = 'cached';
      txt.textContent = isZh() ? `快照 · ${fmtDateShort(state.live.referenceTime)}` : `Snapshot · ${fmtDateShort(state.live.referenceTime)}`;
      banner.hidden = false;
      $('#notice-title').textContent = isZh() ? '当前为离线实采快照' : 'Offline Project Snapshot';
      $('#notice-desc').textContent = isZh()
        ? `暂未连上实时上游，展示项目实采快照 (${fmtDateShort(state.live.referenceTime)} MYT)。`
        : `Upstream unreachable; displaying archived sample (${fmtDateShort(state.live.referenceTime)} MYT).`;
    } else if (state.live.status === 'cached') {
      pill.dataset.status = 'cached';
      const mins = Math.max(1, Math.round((state.live.ageSeconds || 0) / 60));
      txt.textContent = isZh() ? `缓存 · ${mins} 分钟前` : `Cached · ${mins}m ago`;
      banner.hidden = false;
      $('#notice-title').textContent = isZh() ? '使用缓存预报' : 'Cached Forecast';
      $('#notice-desc').textContent = isZh() ? `展示 ${mins} 分钟前获取的 CAMS 缓存预报。` : `Showing CAMS forecast cached ${mins} minutes ago.`;
    } else {
      pill.dataset.status = 'fresh';
      txt.textContent = isZh() ? `实时 · ${refClock} MYT` : `Live · ${refClock} MYT`;
      banner.hidden = true;
    }
  }

  function renderRegionCards() {
    const off = state.departureOffset;
    AREAS.forEach((area) => {
      const r = regionById(area.id);
      const card = document.querySelector(`.region-card[data-area="${area.id}"]`);
      if (!card) return;
      const active = area.id === state.area;
      card.classList.toggle('active', active);
      card.setAttribute('aria-selected', String(active));

      const dep = regionValueAtOffset(r, off);
      const fut = regionValueAtOffset(r, off + 3);
      const badge = $(`#rc-badge-${area.id}`);
      card.dataset.level = badge.dataset.level = String(dep.lv ?? 'missing');
      badge.textContent = dep.lv == null ? sampleLabel(dep, off) : `L${dep.lv} ${LEVELS[state.lang][dep.lv]}`;
      $(`#rc-pm-${area.id}`).textContent = fmtNum(dep.pm);
      const nextEl = $(`#rc-next-${area.id}`);
      if (dep.pm != null && fut.pm != null) {
        const diff = fut.pm - dep.pm;
        nextEl.textContent = `+3h ${fmtNum(fut.pm)} ${Math.abs(diff) < 1 ? '·' : diff > 0 ? '↑' : '↓'}`;
      } else nextEl.textContent = `+3h ${sampleLabel(fut, off + 3)}`;
    });
  }

  function renderHeroCard() {
    const r = regionById(state.area), meta = areaMeta(state.area);
    const label = state.displayName ? state.displayName[state.lang] : (isZh() ? meta.zh : meta.en);
    const off = state.departureOffset;
    $('#hero-area-label').textContent = off === 0
      ? (isZh() ? `${label} · 当前 PM2.5` : `${label} · PM2.5 Now`)
      : (isZh() ? `${label} · +${off}h 出发预报` : `${label} · +${off}h Departure`);
    const displayOnly = meta.model === false;
    $('#hero-card').classList.toggle('reading-only', displayOnly);
    if (displayOnly) $('#hero-area-label').textContent += ` · ${I18N[state.lang].readingOnly}`;

    const dep = regionValueAtOffset(r, off);
    const fut = regionValueAtOffset(r, off + 3);
    const lv = dep.lv;
    const missing = lv == null;
    const dict = I18N[state.lang];
    document.body.dataset.risk = $('#hero-card').dataset.level = String(lv ?? 'missing');
    state.orbRisk = lv ?? 'missing';

    $('#hero-pm').textContent = sampleLabel(dep, off);
    const pill = $('#hero-level-pill');
    pill.hidden = missing;
    pill.dataset.level = String(lv ?? 'missing');
    pill.textContent = missing ? '' : levelText(lv);

    $('#gauge-pin').hidden = missing;
    if (!missing) {
      const capped = Math.max(0, Math.min(dep.pm, 80));
      $('#gauge-pin').style.left = `${(capped / 80) * 100}%`;
    }
    $('#verdict-box').dataset.level = String(lv ?? 'missing');
    $('#verdict-box').hidden = displayOnly && !missing;
    $('#hero-advice').textContent = missing ? dict.liveReadingUnavailable : displayOnly ? '' : adviceFor(lv).general;

    $('#horizon-label').textContent = isZh()
      ? `出发后 3 小时 (${fmtClock(fut.time)})`
      : `3h After Departure (${fmtClock(fut.time)})`;
    $('#horizon-pm').textContent = sampleLabel(fut, off + 3);
    const hLvEl = $('#horizon-level');
    hLvEl.parentElement.dataset.level = hLvEl.dataset.level = String(fut.lv ?? 'missing');
    hLvEl.hidden = fut.lv == null;
    hLvEl.textContent = fut.lv == null ? '' : levelText(fut.lv);

    const deltaEl = $('#horizon-delta');
    if (dep.pm != null && fut.pm != null) {
      const diff = fut.pm - dep.pm;
      if (Math.abs(diff) < 1) { deltaEl.dataset.dir = 'flat'; deltaEl.textContent = isZh() ? '· 与出发接近' : '· Steady'; }
      else if (diff > 0) { deltaEl.dataset.dir = 'up'; deltaEl.textContent = isZh() ? `↑ 升高 ${diff.toFixed(1)}` : `↑ +${diff.toFixed(1)}`; }
      else { deltaEl.dataset.dir = 'down'; deltaEl.textContent = isZh() ? `↓ 下降 ${Math.abs(diff).toFixed(1)}` : `↓ -${Math.abs(diff).toFixed(1)}`; }
    } else { deltaEl.dataset.dir = 'flat'; deltaEl.textContent = ''; }

    $('#hero-stamp').textContent = dep.time ? `${fmtDateShort(dep.time)} MYT` : '—';

    // Windows
    const pts = missing || displayOnly ? [] : regionPoints(r);
    const wins = windowsOf(pts, 3);
    $('.window-grid').hidden = !wins.length;
    if (!wins.length) {
      for (const id of ['win-best-k', 'win-best-t', 'win-best-v', 'win-worst-k', 'win-worst-t', 'win-worst-v']) {
        $(`#${id}`).textContent = '';
      }
    }
    if (wins.length) {
      let best = wins[0], worst = wins[0];
      for (const w of wins) { if (w.mean < best.mean) best = w; if (w.mean > worst.mean) worst = w; }
      const span = (w) => `${fmtClock(pts[w.i].t.toISOString())}–${fmtClock(pts[w.j].t.toISOString())}`;
      const bestLv = levelOf(best.mean) ?? 0, worstLv = levelOf(worst.mean) ?? 0;
      const isDay = (mytParts(pts[best.i].t)?.hour ?? 12) >= 6 && (mytParts(pts[best.i].t)?.hour ?? 12) < 18;
      const good = bestLv < 2;
      $('#win-best-k').textContent = !good ? (isZh() ? '全天偏高 (相对最低)' : 'Lowest Stretch') : isDay ? (isZh() ? '最佳外出 / 通风' : 'Best Time Outside') : (isZh() ? '夜间最干净' : 'Cleanest Night');
      $('#win-worst-k').textContent = isZh() ? '建议避开高峰' : 'Peak Risk Window';
      $('#win-best-t').textContent = span(best); $('#win-worst-t').textContent = span(worst);
      $('#win-best-v').textContent = isZh() ? `均值 ${best.mean.toFixed(1)} · L${bestLv}` : `Mean ${best.mean.toFixed(1)} · L${bestLv}`;
      $('#win-worst-v').textContent = isZh() ? `均值 ${worst.mean.toFixed(1)} · L${worstLv}` : `Mean ${worst.mean.toFixed(1)} · L${worstLv}`;
      $('#win-best-tile').dataset.good = String(good);
      $('#win-worst-tile').dataset.good = String(worstLv <= 1);
    }

    // Audience
    $('.audience-block').hidden = missing || displayOnly;
    for (const id of ['persona-advice', 'persona-why', 'persona-next']) $(`#${id}`).textContent = '';
    if (missing || displayOnly) return;

    const p = PERSONAS.find((x) => x.id === state.persona) || PERSONAS[0];
    $$('.pill-tab').forEach((btn) => {
      const sel = btn.dataset.persona === p.id;
      btn.classList.toggle('active', sel);
      btn.setAttribute('aria-selected', String(sel));
    });
    const shownLv = Math.min(3, lv + p.offset);
    let advice = adviceFor(shownLv)[p.kind] || adviceFor(lv)[p.kind];
    if (p.extra && wins.length) advice += isZh() ? ' 把重体力时段调至最佳窗口，其余每小时入室休息 15 分钟。' : ' Shift heavy tasks into the cleanest window and rest indoors 15m hourly.';
    $('#persona-advice').textContent = advice;
    $('#persona-why').textContent = isZh() ? p.whyZh : p.whyEn;
    const nextLv = fut.lv;
    if (nextLv == null) return;
    if (nextLv > lv) $('#persona-next').textContent = isZh() ? `↑ 3 小时后 (${fmtClock(fut.time)}) 升至 L${nextLv} ${LEVELS.zh[nextLv]}，建议提前关窗。` : `↑ Rises to L${nextLv} ${LEVELS.en[nextLv]} by ${fmtClock(fut.time)}.`;
    else if (nextLv < lv) $('#persona-next').textContent = isZh() ? `↓ 3 小时后 (${fmtClock(fut.time)}) 回落至 L${nextLv} ${LEVELS.zh[nextLv]}，可稍后出门。` : `↓ Drops to L${nextLv} ${LEVELS.en[nextLv]} by ${fmtClock(fut.time)}.`;
    else $('#persona-next').textContent = isZh() ? `· 接下来 3 小时维持 L${lv} ${LEVELS.zh[lv]}。` : `· Holds at L${lv} ${LEVELS.en[lv]} over the next 3 hours.`;
  }

  function renderCompare() {
    const panel = $('#compare-panel');
    panel.hidden = !state.compareOpen;
    $('#btn-toggle-compare').setAttribute('aria-expanded', String(state.compareOpen));
    if (!state.compareOpen) return;

    const orig = regionById(state.area), dest = regionById(state.compareDest);
    const off = state.departureOffset;
    const origVal = regionValueAtOffset(orig, off), destVal = regionValueAtOffset(dest, off);
    const destMeta = areaMeta(state.compareDest);
    const destName = isZh() ? destMeta.zh.split(' · ')[0] : destMeta.en.split(' · ')[0];

    if (state.area === state.compareDest) {
      $('#compare-copy').textContent = isZh() ? '两地位于同一监测区域，请选择其他区域对比。' : 'Origin and destination share the same regional grid.';
      return;
    }
    $('#compare-copy').textContent = I18N[state.lang].compareUnavailable;
    if (origVal.pm != null && destVal.pm != null) {
      const diff = destVal.pm - origVal.pm;
      $('#compare-copy').textContent = isZh()
        ? `${destName} 同时刻为 ${destVal.pm.toFixed(1)} µg/m³ (${levelText(destVal.lv)})，比当前出发地${diff >= 0 ? '高' : '低'} ${Math.abs(diff).toFixed(1)} µg/m³。`
        : `${destName} is ${destVal.pm.toFixed(1)} µg/m³ (${levelText(destVal.lv)}), ${Math.abs(diff).toFixed(1)} µg/m³ ${diff >= 0 ? 'higher' : 'lower'} than origin.`;
    }
  }

  function renderLiveChart() {
    const host = $('#live-chart-host'), r = regionById(state.area);
    const departure = regionValueAtOffset(r, state.departureOffset);
    const pts = regionPoints(r);
    const departureIndex = pts.findIndex((p) => p.t.toISOString() === departure.time);
    state.pts = pts; state.cursor = departureIndex; state.pinned = false; state.pinnedIdx = 0; state.geom = null;
    $('#live-chart-tip').hidden = true;
    const displayOnly = areaMeta(state.area).model === false;
    const dict = I18N[state.lang];
    $('#live-curve-title').textContent = displayOnly ? dict.displayCurveTitle : dict.curveTitle;
    const scrubber = $('#live-scrubber');
    if (scrubber) scrubber.disabled = pts.length < 2;
    clearChartReadout(departure);
    if (pts.length < 2) {
      host.textContent = departure.lv == null ? dict.liveReadingUnavailable : dict.noForecast;
      for (const id of ['kpi-peak', 'kpi-peak-at', 'kpi-mean', 'kpi-over', 'kpi-over-unit']) $(`#${id}`).textContent = '—';
      return;
    }

    let peak = pts[0]; for (const p of pts) if (p.v > peak.v) peak = p;
    const mean = pts.reduce((s, p) => s + p.v, 0) / pts.length;
    const over = pts.filter((p) => p.v >= thresholds()[1]).length;
    $('#kpi-peak').textContent = peak.v.toFixed(1); $('#kpi-peak-at').textContent = fmtClock(peak.t.toISOString());
    $('#kpi-mean').textContent = mean.toFixed(1); $('#kpi-over').textContent = String(over); $('#kpi-over-unit').textContent = `/ ${pts.length}h`;

    const narrow = window.matchMedia('(max-width: 640px)').matches;
    const W = narrow ? 380 : 1040, H = narrow ? 195 : 210, L = 36, R = 16, T = 18, B = 28;
    const maxV = Math.max(65, Math.ceil(Math.max(...pts.map((p) => p.v)) / 10) * 10);
    const start = pts[0].t, duration = pts.at(-1).t - start;
    const x = (i) => L + ((pts[i].t - start) * (W - L - R)) / duration;
    const y = (v) => T + (1 - v / maxV) * (H - T - B);
    state.geom = { W, H, L, R, T, B, x, y, maxV };

    const wins = departure.lv != null ? windowsOf(pts, 3) : [];
    let bestWin = wins[0]; for (const w of wins) if (w.mean < bestWin.mean) bestWin = w;
    const bandX = bestWin ? x(bestWin.i) : 0, bandW = bestWin ? x(bestWin.j) - x(bestWin.i) : 0;

    const yTop = y(maxV), yBot = y(0), spanY = yBot - yTop;
    const stopPos = (val) => Math.max(0, Math.min(1, (y(val) - yTop) / spanY)).toFixed(3);
    const segments = [];
    pts.forEach((p, i) => {
      if (i === 0 || p.t - pts[i - 1].t !== HOUR_MS) segments.push([]);
      segments.at(-1).push({ x: x(i), y: y(p.v) });
    });
    const lineD = segments.map(catmullRomPath).join(' ');
    const areaD = segments.filter((s) => s.length > 1).map((s) =>
      `${catmullRomPath(s)} L${s.at(-1).x.toFixed(1)},${yBot.toFixed(1)} L${s[0].x.toFixed(1)},${yBot.toFixed(1)} Z`).join(' ');
    const isolated = segments.filter((s) => s.length === 1).map(([p]) =>
      `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3" fill="url(#hgLineGrad)"/>`).join('');

    const thLines = thresholds().filter((v) => v < maxV).map((v) => `
      <line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--border-strong)" stroke-dasharray="4 4" stroke-width="1"/>
      <text x="${L - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="10.5">${v}</text>`).join('');
    const step = narrow ? 6 : 4;
    const xTicks = pts.map((p, i) => (i % step === 0 || i === pts.length - 1) ? `<text x="${x(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--muted)" font-size="10.5">${fmtClock(p.t.toISOString())}</text>` : '').join('');

    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" tabindex="0" aria-label="${isZh() ? '未来24小时浓度曲线' : '24-hour trajectory'}">
      <defs>
        <linearGradient id="hgLineGrad" gradientUnits="userSpaceOnUse" x1="0" y1="${yTop}" x2="0" y2="${yBot}">
          <stop offset="0%" stop-color="var(--l3)"/><stop offset="${stopPos(55)}" stop-color="var(--l3)"/>
          <stop offset="${stopPos(40)}" stop-color="var(--l2)"/><stop offset="${stopPos(22)}" stop-color="var(--l1)"/>
          <stop offset="${stopPos(12)}" stop-color="var(--l0)"/><stop offset="100%" stop-color="var(--l0)"/>
        </linearGradient>
        <linearGradient id="hgAreaGrad" gradientUnits="userSpaceOnUse" x1="0" y1="${yTop}" x2="0" y2="${yBot}">
          <stop offset="0%" stop-color="var(--l3)" stop-opacity="0.22"/>
          <stop offset="${stopPos(45)}" stop-color="var(--l2)" stop-opacity="0.14"/>
          <stop offset="${stopPos(20)}" stop-color="var(--l1)" stop-opacity="0.09"/>
          <stop offset="100%" stop-color="var(--l0)" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      ${bestWin ? `<rect x="${bandX.toFixed(1)}" y="${T}" width="${bandW.toFixed(1)}" height="${(yBot - T).toFixed(1)}" fill="var(--l0)" opacity="0.11" rx="6"/>
        ${bandW > 36 ? `<text x="${(bandX + bandW / 2).toFixed(1)}" y="${T + 13}" text-anchor="middle" fill="var(--l0)" font-size="10" font-weight="700">${isZh() ? '最佳 3h 窗口' : 'BEST 3H'}</text>` : ''}` : ''}
      ${thLines}
      <path d="${areaD}" fill="url(#hgAreaGrad)"/>
      <path d="${lineD}" fill="none" stroke="url(#hgLineGrad)" stroke-width="2.8" stroke-linecap="round"/>
      ${isolated}
      <circle cx="${x(pts.indexOf(peak)).toFixed(1)}" cy="${y(peak.v).toFixed(1)}" r="4" fill="var(--surface-solid)" stroke="var(--ink)" stroke-width="2"/>
      <g class="cross" hidden><line class="cross-line" y1="${T}" y2="${yBot.toFixed(1)}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>
        <circle class="cross-dot" r="5" fill="var(--surface-solid)" stroke="var(--accent)" stroke-width="2.5"/></g>
      ${xTicks}
    </svg>`;
    wireLiveChart(host.querySelector('svg'), departureIndex, departure);
  }

  function clearChartReadout(departure) {
    $('#ro-when').textContent = fmtClock(departure.time);
    $('#ro-v').textContent = fmtNum(departure.pm);
    const pill = $('#ro-lv');
    pill.dataset.level = String(departure.lv ?? 'missing');
    pill.textContent = departure.lv == null ? sampleLabel(departure, state.departureOffset) : levelText(departure.lv);
    $('#ro-delta').textContent = '';
    $('#curve-live-aria').textContent = pill.textContent;
    $('#live-chart-tip').hidden = true;
    $('#live-chart-host svg .cross')?.setAttribute('hidden', '');
  }

  function paintChartCursor(idx, { tip = false } = {}) {
    const pts = state.pts, g = state.geom;
    if (!pts.length || !g) return;
    const i = Math.max(0, Math.min(pts.length - 1, idx));
    const changed = state.cursor !== i;
    state.cursor = i;
    const p = pts[i], px = g.x(i), py = g.y(p.v), lv = levelOf(p.v) ?? 0;
    const clock = fmtClock(p.t.toISOString()), dateStr = dayTick(p.t);

    const cross = $('#live-chart-host svg')?.querySelector('.cross');
    if (cross) {
      cross.removeAttribute('hidden');
      cross.querySelector('.cross-line').setAttribute('x1', px);
      cross.querySelector('.cross-line').setAttribute('x2', px);
      cross.querySelector('.cross-dot').setAttribute('cx', px);
      cross.querySelector('.cross-dot').setAttribute('cy', py);
    }

    const now = regionValueAtOffset(regionById(state.area), 0);
    const isNow = p.t.toISOString() === now.time;
    $('#ro-when').textContent = isNow ? (isZh() ? `现在 ${clock}` : `Now ${clock}`) : `${dateStr} ${clock}`;
    $('#ro-v').textContent = fmtNum(p.v);
    const lvEl = $('#ro-lv'); lvEl.dataset.level = String(lv); lvEl.textContent = levelText(lv);

    const delta = p.v - now.pm, dEl = $('#ro-delta');
    if (now.lv == null || isNow) { dEl.textContent = ''; dEl.dataset.dir = 'flat'; }
    else if (Math.abs(delta) < 0.5) { dEl.textContent = isZh() ? '与现在接近' : 'Close to now'; dEl.dataset.dir = 'flat'; }
    else if (delta > 0) { dEl.textContent = isZh() ? `↑ 比现在高 ${delta.toFixed(1)}` : `↑ +${delta.toFixed(1)}`; dEl.dataset.dir = 'up'; }
    else { dEl.textContent = isZh() ? `↓ 比现在低 ${Math.abs(delta).toFixed(1)}` : `↓ -${Math.abs(delta).toFixed(1)}`; dEl.dataset.dir = 'down'; }

    const scrub = $('#live-scrubber');
    if (scrub && Number(scrub.value) !== i) scrub.value = String(i);

    const tipEl = $('#live-chart-tip');
    if (tip) {
      tipEl.hidden = false;
      tipEl.innerHTML = `<span class="tip-t">${dateStr} ${clock}</span><span class="tip-v">${fmtNum(p.v)} µg/m³</span><span class="tip-l">${levelText(lv)}</span>`;
      const ratio = px / g.W;
      tipEl.dataset.edge = ratio < 0.16 ? 'left' : ratio > 0.84 ? 'right' : 'mid';
      tipEl.style.left = `${ratio * 100}%`; tipEl.style.top = `${(py / g.H) * 100}%`;
    } else tipEl.hidden = true;

    $('#curve-live-aria').textContent = `${dateStr} ${clock}, ${fmtNum(p.v)} µg/m³, ${levelText(lv)}`;
    if (changed && state.mapTimeMode === 'scrub') paintLiveMap();
  }

  function wireLiveChart(svg, departureIndex, departure) {
    if (!svg) return;
    const scrub = $('#live-scrubber'), n = state.pts.length;
    scrub.max = String(n - 1); scrub.value = String(Math.max(0, state.cursor));
    const idxFromX = (cx) => {
      const rect = svg.getBoundingClientRect(), { W, x } = state.geom;
      const pointerX = ((cx - rect.left) / rect.width) * W;
      return state.pts.reduce((nearest, _, i) => Math.abs(x(i) - pointerX) < Math.abs(x(nearest) - pointerX) ? i : nearest, 0);
    };
    svg.addEventListener('pointermove', (ev) => { if (ev.pointerType !== 'touch' || ev.buttons) paintChartCursor(idxFromX(ev.clientX), { tip: true }); });
    svg.addEventListener('pointerdown', (ev) => {
      const idx = Math.max(0, Math.min(n - 1, idxFromX(ev.clientX)));
      state.pinned = true; state.pinnedIdx = idx; state.mapTimeMode = 'scrub';
      paintChartCursor(idx, { tip: true }); paintLiveMap();
    });
    svg.addEventListener('pointerleave', () => {
      if (state.pinned || departureIndex >= 0) paintChartCursor(state.pinned ? state.pinnedIdx : departureIndex);
      else { state.cursor = -1; clearChartReadout(departure); paintLiveMap(); }
    });
    svg.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(ev.key)) return;
      ev.preventDefault();
      const next = Math.max(0, Math.min(n - 1, ev.key === 'Home' ? 0 : ev.key === 'End' ? n - 1 : state.cursor + (ev.key === 'ArrowRight' ? 1 : -1)));
      state.pinned = true; state.pinnedIdx = next; state.mapTimeMode = 'scrub';
      paintChartCursor(next, { tip: false }); paintLiveMap();
    });
    scrub.oninput = () => {
      const idx = Number(scrub.value);
      state.pinned = true; state.pinnedIdx = idx; state.mapTimeMode = 'scrub';
      paintChartCursor(idx, { tip: false }); paintLiveMap();
    };
    if (departureIndex >= 0) paintChartCursor(departureIndex);
  }

  function renderTrustStrip() {
    const r = regionById(state.area);
    if (r && state.live) {
      const km = haversineKm(r.lat, r.lon, r.dataLat ?? r.lat, r.dataLon ?? r.lon);
      const scale = state.live.nativeScaleKm || 45;
      const age = Number.isFinite(state.live.ageSeconds) ? state.live.ageSeconds : null;
      const mins = age == null ? null : Math.max(0, Math.round(age / 60));
      $('#trust-grid-v').textContent = isZh()
        ? `~${scale} km 格点 · 距中心 ${km.toFixed(1)} km`
        : `~${scale} km cell · ${km.toFixed(1)} km offset`;
      if (state.liveSource === 'snapshot') {
        // 快照里的 ageSeconds 是"生成那一刻"的年龄，不能拿来当"多久前获取"
        const when = fmtDateShort(state.live.referenceTime);
        $('#trust-grid-p').textContent = isZh()
          ? `来自 Open-Meteo / CAMS 模式格点（内置快照 · ${when} MYT），非地面单点仪器。`
          : `Open-Meteo / CAMS grid point (built-in snapshot · ${when} MYT); not a roadside monitor.`;
      } else if (mins == null) {
        $('#trust-grid-p').textContent = isZh()
          ? '来自 Open-Meteo / CAMS 模式格点（获取时间未知），非地面单点仪器。'
          : 'Open-Meteo / CAMS grid point (retrieval time unknown); not a roadside monitor.';
      } else {
        $('#trust-grid-p').textContent = isZh()
          ? `来自 Open-Meteo / CAMS 模式格点（${mins} 分钟前获取），非地面单点仪器。`
          : `Open-Meteo / CAMS grid point (${mins}m ago); not a roadside monitor.`;
      }
    }
    if (!r) {
      $('#trust-grid-v').textContent = '—';
      $('#trust-grid-p').textContent = I18N[state.lang].liveReadingUnavailable;
    }
    if (areaMeta(state.area).model === false) {
      $('#trust-model-v').textContent = I18N[state.lang].readingOnly;
      $('#trust-model-p').textContent = I18N[state.lang].displayModelNote;
      return;
    }

    // 区间版本决定取哪一组记录：fixed 用 calibrated 子项，adaptive 直接用节点/总体记录。
    // 本区与总体必须来自同一版本，否则会出现"总体 88.1%、括号里却是本站 n"这种错配。
    const interval = state.boot?.interval;
    const metrics = interval?.metrics?.test;
    const nodeRecord = metrics?.by_node?.[state.area];
    const local = interval?.version === 'fixed' ? nodeRecord?.calibrated : nodeRecord;
    const overall = interval?.version === 'fixed' ? metrics?.calibrated : metrics?.overall;
    const builtin = state.bootSource !== 'api';
    const pct = (value) => (Number.isFinite(value) ? (value * 100).toFixed(1) : null);
    const localPct = pct(local?.PICP);
    const localWidth = Number.isFinite(local?.MPIW) ? Number(local.MPIW).toFixed(1) : null;

    if (localPct == null) {
      $('#trust-model-v').textContent = isZh() ? '本区暂无区间统计' : 'No per-site interval statistics';
    } else {
      $('#trust-model-v').textContent = isZh()
        ? `本区 90% 区间实测覆盖 ${localPct}%${localWidth ? ` (宽 ${localWidth} µg/m³)` : ''}`
        : `90% interval covers ${localPct}% here${localWidth ? ` (width ${localWidth})` : ''}`;
    }

    const overallPct = pct(overall?.PICP);
    const nText = Number.isFinite(overall?.n_samples) ? Number(overall.n_samples).toLocaleString() : '—';
    const suffix = builtin ? (isZh() ? ' · 内置历史样本' : ' · built-in sample') : '';
    $('#trust-model-p').textContent = overallPct == null
      ? (isZh() ? '总体区间统计暂缺。' : 'Overall interval statistics unavailable.')
      : (isZh()
        ? `2026 测试集总体覆盖 ${overallPct}%（n=${nText}）${suffix}。注：此为团队 M5 历史回测性能，与上方外部 CAMS 实时流独立。`
        : `Overall test PICP ${overallPct}% (n=${nText})${suffix}. Separate from live CAMS feed.`);
  }

  // ------------------------------------------------------------------ 7. VIEW 2: MALAYSIA NATIONWIDE
  function renderMalaysiaView() {
    const data = state.malaysia || FB.malaysiaFallback;
    if (!data) return;
    const regions = data.regions || [];
    $('#my-status').textContent = `${data.status === 'fresh' ? (isZh() ? '实时 CAMS' : 'Live CAMS') : (isZh() ? '缓存快照' : 'Cached')} · ${fmtDateShort(data.referenceTime)} MYT`;

    const key = (n) => (n === 'Pulau Pinang' ? 'Penang' : n.replace(/^W\.P\. /, ''));
    const stateMean = (stName) => {
      const k = key(stName);
      const pts = regions.filter((p) => p.id.split(' · ')[0] === k && Number.isFinite(p.current));
      return pts.length ? pts.reduce((s, x) => s + x.current, 0) / pts.length : null;
    };

    const drawSide = (elId, list, vb) => {
      const host = $(elId); if (!host) return;
      const stroke = state.theme === 'dark' ? '#0c1419' : '#ffffff';
      host.innerHTML = `<svg viewBox="${vb}">${list.map((s) => {
        const v = stateMean(s.state), lv = levelOf(v), fill = lv != null ? LEVEL_HEX[lv] : '#94a3b8';
        return `<path d="${s.d}" fill="${fill}" fill-opacity="0.82" stroke="${stroke}" stroke-width="1"><title>${s.state}: ${v != null ? v.toFixed(1) + ' µg/m³' : 'N/A'}</title></path>`;
      }).join('')}</svg>`;
    };

    const svgMap = FB.malaysiaStatesSvg;
    if (svgMap) {
      drawSide('#my-west-svg', svgMap.west, '0 0 340 360');
      drawSide('#my-east-svg', svgMap.east, '0 0 420 300');
    }

    const sorted = [...regions].sort((a, b) => (b.current ?? -1) - (a.current ?? -1));
    $('#my-points-grid').innerHTML = sorted.map((p) => {
      const lv = p.currentLevel ?? levelOf(p.current) ?? 0;
      const col = p.current != null ? LEVEL_HEX[lv] : '#64748b';
      return `<div class="my-pt-card"><div><span class="my-pt-name">${p.id}</span><div style="font-size:11.5px;color:var(--muted)">+3h ${fmtNum(p.forecast)}</div></div><span class="my-pt-val" style="color:${col}">${fmtNum(p.current)}</span></div>`;
    }).join('');
  }

  // ------------------------------------------------------------------ 8. VIEW 3: MODEL REPLAY
  function replayRows({ fields, rows }) {
    return rows.map((vals) => Object.fromEntries(fields.map((field, i) => [field, vals[i]])));
  }

  // The local server can stop while Chrome still has the dashboard open. The
  // archives contain only the frozen experiment, never live air or user locations.
  const replayPacks = new Map();
  async function loadReplayPack(split) {
    if (!replayPacks.has(split)) {
      const task = (async () => {
        const res = await fetch(`/replay/${split}.json.gz`);
        if (!res.ok) throw new Error('Replay archive unavailable');
        const blob = await res.blob();
        // Some static hosts have already decoded Content-Encoding: gzip.
        const magic = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
        const stream = magic[0] === 31 && magic[1] === 139
          ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob.stream();
        const pack = await new Response(stream).json();
        if (pack.split !== split || !pack.series || !pack.snapshots || !pack.nodes?.length) {
          throw new Error('Invalid replay archive');
        }
        return pack;
      })().catch(() => {
        replayPacks.delete(split);
        return null;
      });
      replayPacks.set(split, task);
    }
    const pack = await replayPacks.get(split);
    const version = state.boot?.version;
    if (!pack || !version || ['commit', 'featureHash', 'panelHash'].some((key) =>
      !version[key] || pack.version?.[key] !== version[key])) return null;
    return pack;
  }

  async function loadReplaySeries(city, split) {
    try {
      const res = await fetch(`/api/series?node=${encodeURIComponent(city)}&split=${split}`,
        { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        const rows = replayRows(await res.json());
        if (rows.length) return { rows, status: null };
      }
    } catch (_) {}
    const saved = (await loadReplayPack(split))?.series[city];
    if (saved?.rows.length) return { rows: replayRows(saved), status: split === 'test' ? 'savedTest' : 'savedVal' };
    const sample = OFFLINE_REPLAY.find((entry) => entry.city === city && entry.split === split);
    const fb = sample && FB.seriesFallback?.[sample.city];
    if (fb?.rows.length) return { rows: replayRows(fb), status: 'offlineTest', sample };
    return { rows: [], status: split === 'val' ? 'offlineValUnavailable' : 'replayUnavailable' };
  }

  async function loadSnapshot(ts, split, rule) {
    if (!state.rpSource?.status || state.rpSource.sample) {
      try {
        const res = await fetch(`/api/snapshot?time=${encodeURIComponent(ts)}&mode=current&rule=${rule}`,
          { cache: 'no-store', signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          const nodes = await res.json();
          return nodes.some((n) => Number.isFinite(n.pm) || Number.isFinite(n.windSpeed)) ? nodes : null;
        }
      } catch (_) {}
    }
    const pack = await loadReplayPack(split);
    const frame = pack?.snapshots[ts];
    if (frame?.length && frame.length === pack.nodes.length) {
      return pack.nodes.map((node, i) => {
        const [pm, windSpeed, windDirection] = frame[i];
        return { ...node, pm, level: levelOf(pm), windSpeed, windDirection };
      });
    }
    return split === 'test' ? FB.snapshotsFallback?.[ts] ?? null : null;
  }

  function renderReplayStatus() {
    const status = $('#rp-status');
    const dict = I18N[state.lang];
    const { status: key, sample } = state.rpSource || {};
    const label = key ? dict[key] : '';
    status.hidden = !label;
    $('#rp-retry').hidden = !sample && (state.rpRows.length > 0 || key === 'replayLoading');
    $('#rp-status-text').textContent = sample
      ? `${label} · ${isZh() ? areaMeta(sample.city).zh : areaMeta(sample.city).en} · ${sample.start.slice(0, 16).replace('T', ' ')} – ${sample.end.slice(0, 16).replace('T', ' ')} MYT`
      : label;
    if (!state.rpRows.length) {
      $('#rp-issue-lbl').textContent = dict.replayIssue;
      $('#rp-valid-lbl').textContent = dict.replayForecast;
    }
  }

  function pauseReplay() {
    state.rpPlaying = false;
    clearInterval(state.rpTimer);
    syncPlayButton();
  }

  function resetReplayFrame() {
    state.rpRows = [];
    state.rpIdx = 0;
    state.rpSnapshot = null;
    state.rpSnapshotPending = false;
    state.rpFrame += 1;
    state.rpReveal = false;
    pauseReplay();
    $('#rp-date').value = $('#rp-date').min = $('#rp-date').max = '';
    $('#rp-date-range').textContent = '';
    $('#rp-scenarios').hidden = true;
    for (const id of ['rp-hour-select', 'rp-moments-strip', 'rp-chart-host', 'rp-outcome-text']) $(`#${id}`).replaceChildren();
    for (const id of ['rp-now-pm', 'rp-pred-pm', 'rp-interval-range', 'rp-prob-text']) {
      $(`#${id}`).textContent = '—';
    }
    for (const id of ['rp-now-lv', 'rp-pred-lv']) {
      const el = $(`#${id}`);
      el.textContent = '';
      delete el.dataset.level;
    }
    for (const bar of $('#rp-prob-bar').children) bar.style.width = '0%';
    $('#rp-outcome-box').hidden = true;
    $('#rp-reveal-btn').setAttribute('aria-pressed', 'false');
    renderReplayMap();
  }

  function setReplayControls(enabled) {
    for (const id of ['rp-date', 'rp-hour-select', 'rp-prev', 'rp-play', 'rp-next', 'rp-show-all-nodes', 'rp-reveal-btn', 'btn-export-csv']) {
      $(`#${id}`).disabled = !enabled;
    }
  }

  async function initReplayView() {
    const request = ++state.rpRequest;
    if (state.rpRows.length && !state.rpSource?.sample) {
      state.rpLastTime[state.rpSplit] = state.rpRows[state.rpIdx].timestamp;
    }
    state.rpCity = $('#rp-city').value; state.rpSplit = $('#rp-split').value; state.rpRule = $('#rp-rule').value;
    state.rpSource = { status: 'replayLoading' };
    resetReplayFrame();
    setReplayControls(false);
    renderReplayStatus();
    renderBenchSection();

    const result = await loadReplaySeries(state.rpCity, state.rpSplit);
    if (request !== state.rpRequest) return;
    const { rows } = result;
    state.rpSource = { status: result.status, sample: result.sample };
    state.rpRows = rows;
    renderReplayStatus();
    renderReplayMap();
    if (!rows.length) return;
    setReplayControls(true);

    const dateInput = $('#rp-date');
    dateInput.min = rows[0].timestamp.slice(0, 10);
    dateInput.max = rows[rows.length - 1].timestamp.slice(0, 10);
    $('#rp-date-range').textContent = `${dateInput.min} – ${dateInput.max}`;

    const preferred = result.sample ? FB.featuredIssueTime : state.rpLastTime[state.rpSplit] ?? DEMO_ISSUE_TIME;
    const selected = rows.findIndex((r) => r.timestamp === preferred);
    state.rpIdx = selected >= 0 ? selected : Math.floor(rows.length / 2);

    renderNotableMoments();
    await renderReplayFrame();
  }

  function renderNotableMoments() {
    const rows = state.rpRows; if (!rows.length) return;
    const title = state.rpSource?.sample ? 'rpScenariosOffline'
      : state.rpSplit === 'val' ? 'rpScenariosVal' : 'rpScenariosTest';
    $('#rp-scenarios-title').textContent = I18N[state.lang][title];
    const ruleCol = { M5_val_tuned: 'pred_m5_tuned', M5_fixed: 'pred_m5_fixed', M6: 'pred_m6', M7: 'pred_m7' }[state.rpRule];
    let rise = null, drop = null, peak = null, seam = null;
    rows.forEach((r, i) => {
      const d = r.reg - r.pm2_5;
      if (!rise || d > rise.d) rise = { i, r, d };
      if (!drop || d < drop.d) drop = { i, r, d };
      if (!peak || (r[ruleCol] * 1000 + r.reg) > (peak.r[ruleCol] * 1000 + peak.r.reg)) peak = { i, r };
      if (!seam && r.timestamp.endsWith('20:00:00') && r.pm2_5 >= 35) seam = { i, r };
    });
    if (!seam) { const si = rows.findIndex((r) => r.timestamp.endsWith('20:00:00')); if (si >= 0) seam = { i: si, r: rows[si] }; }

    const items = [
      rise && { k: isZh() ? '⚡ 预测骤升时刻' : '⚡ Sharp Rise', v: `+${rise.d.toFixed(1)} µg/m³`, t: rise.r.timestamp.slice(0, 16).replace('T', ' '), i: rise.i },
      drop && { k: isZh() ? '↓ 预测回落时刻' : '↓ Rapid Easing', v: `${drop.d.toFixed(1)} µg/m³`, t: drop.r.timestamp.slice(0, 16).replace('T', ' '), i: drop.i },
      peak && { k: isZh() ? '▲ 最高预测风险' : '▲ Peak Forecast', v: `${peak.r.reg.toFixed(1)} · L${peak.r[ruleCol]}`, t: peak.r.timestamp.slice(0, 16).replace('T', ' '), i: peak.i },
      seam && { k: isZh() ? '🕒 20:00 模式接缝' : '🕒 20:00 Seam', v: `${seam.r.pm2_5.toFixed(1)} µg/m³`, t: seam.r.timestamp.slice(0, 16).replace('T', ' '), i: seam.i },
    ].filter(Boolean);

    $('#rp-moments-strip').innerHTML = items.map((m) => `
      <button type="button" class="moment-btn" data-moment-idx="${m.i}">
        <span class="moment-k">${m.k}</span>
        <span class="moment-v">${m.v}</span>
        <span class="moment-t">${m.t} MYT</span>
      </button>`).join('');
    $('#rp-scenarios').hidden = false;
    $$('.moment-btn').forEach((b) => {
      b.onclick = () => {
        pauseReplay();
        state.rpIdx = Number(b.dataset.momentIdx);
        renderReplayFrame();
        // The shortcuts sit below the map. Bring the selected time and forecast back into view.
        const controls = $('#view-replay .control-bar');
        const offset = controls.getBoundingClientRect().top - $('.topbar').getBoundingClientRect().bottom - 12;
        if (offset < 0) window.scrollBy(0, offset);
        $('#rp-date').focus({ preventScroll: true });
      };
    });
  }

  function syncDateAndHours(curRow) {
    const day = curRow.timestamp.slice(0, 10);
    $('#rp-date').value = day;
    const hourSel = $('#rp-hour-select');
    hourSel.innerHTML = '';
    state.rpRows.forEach((r, idx) => {
      if (r.timestamp.startsWith(day)) {
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = r.timestamp.slice(11, 16);
        hourSel.appendChild(opt);
      }
    });
    hourSel.value = String(state.rpIdx);
  }

  async function renderReplayFrame({ refreshSnapshot = true } = {}) {
    const r = state.rpRows[state.rpIdx]; if (!r) return;
    syncDateAndHours(r);

    const ruleCol = { M5_val_tuned: 'pred_m5_tuned', M5_fixed: 'pred_m5_fixed', M6: 'pred_m6', M7: 'pred_m7' }[state.rpRule];
    const nowLv = levelOf(r.pm2_5) ?? 0, predLv = r[ruleCol] ?? levelOf(r.reg) ?? 0;

    $('#rp-issue-lbl').textContent = isZh() ? `发布时刻 (${r.timestamp.slice(5, 16).replace('T', ' ')})` : `Issue (${r.timestamp.slice(5, 16).replace('T', ' ')})`;
    $('#rp-valid-lbl').textContent = isZh() ? `M5 +3h 预测 (${r.valid_time.slice(11, 16)})` : `M5 +3h (${r.valid_time.slice(11, 16)})`;
    $('#rp-now-pm').textContent = fmtNum(r.pm2_5); $('#rp-now-lv').dataset.level = String(nowLv); $('#rp-now-lv').textContent = `L${nowLv}`;
    $('#rp-pred-pm').textContent = fmtNum(r.reg); $('#rp-pred-lv').dataset.level = String(predLv); $('#rp-pred-lv').textContent = `L${predLv}`;
    $('#rp-interval-range').textContent = (r.cal_lo != null && r.cal_hi != null) ? `${fmtNum(r.cal_lo)} – ${fmtNum(r.cal_hi)} µg/m³` : `${fmtNum(r.q05)} – ${fmtNum(r.q95)} µg/m³`;

    const probs = [r.p0 || 0, r.p1 || 0, r.p2 || 0, r.p3 || 0];
    const bars = $('#rp-prob-bar').children;
    for (let k = 0; k < 4; k += 1) bars[k].style.width = `${(probs[k] * 100).toFixed(1)}%`;
    $('#rp-prob-text').textContent = probs.map((p, k) => `L${k} ${(p * 100).toFixed(0)}%`).join(' · ');

    $('#rp-outcome-box').hidden = !state.rpReveal;
    $('#rp-reveal-btn').setAttribute('aria-pressed', String(state.rpReveal));
    if (state.rpReveal) {
      const err = r.reg - r.target_pm25_3h;
      const inBand = r.cal_lo != null ? (r.target_pm25_3h >= r.cal_lo && r.target_pm25_3h <= r.cal_hi) : null;
      $('#rp-outcome-text').textContent = isZh()
        ? `实际 CAMS 结果：${fmtNum(r.target_pm25_3h)} µg/m³ (L${r.y_true}) · M5 误差 ${err >= 0 ? '+' : ''}${err.toFixed(1)}${inBand != null ? (inBand ? ' · ✓ 落入 90% 区间' : ' · ✕ 落在区间外') : ''}`
        : `Actual CAMS: ${fmtNum(r.target_pm25_3h)} µg/m³ (L${r.y_true}) · M5 err ${err >= 0 ? '+' : ''}${err.toFixed(1)}${inBand != null ? (inBand ? ' · ✓ Inside 90% band' : ' · ✕ Outside band') : ''}`;
    }

    renderReplayChart();
    if (!refreshSnapshot) { renderReplayMap(); return; }
    const frame = ++state.rpFrame;
    state.rpSnapshot = null;
    state.rpSnapshotPending = true;
    renderReplayMap();
    const snapshot = await loadSnapshot(r.timestamp, state.rpSplit, state.rpRule);
    if (frame !== state.rpFrame) return;
    state.rpSnapshot = snapshot;
    state.rpSnapshotPending = false;
    renderReplayMap();
  }

  function renderReplayChart() {
    const host = $('#rp-chart-host'), slice = state.rpRows.slice(Math.max(0, state.rpIdx - 23), state.rpIdx + 1);
    if (!slice.length) return;
    const cur = slice[slice.length - 1], W = 620, H = 215, L = 36, R = 24, T = 18, B = 28;
    const allVals = slice.map((s) => s.pm2_5).concat([cur.reg, cur.cal_hi || cur.q95 || 0, state.rpReveal ? cur.target_pm25_3h : 0]);
    const maxV = Math.max(65, Math.ceil(Math.max(...allVals.filter(Number.isFinite)) / 10) * 10);
    const totalSlots = slice.length + 2;
    const x = (i) => L + (i * (W - L - R)) / Math.max(1, totalSlots - 1);
    const y = (v) => T + (1 - v / maxV) * (H - T - B);
    const obsPath = catmullRomPath(slice.map((s, i) => ({ x: x(i), y: y(s.pm2_5) })));
    const fxX = x(totalSlots - 1), issueX = x(slice.length - 1);
    const lo = cur.cal_lo ?? cur.q05 ?? cur.reg, hi = cur.cal_hi ?? cur.q95 ?? cur.reg;
    const thLines = thresholds().filter((v) => v < maxV).map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--border-strong)" stroke-dasharray="4 4" stroke-width="1"/><text x="${L - 5}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="10">${v}</text>`).join('');

    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Model replay forecast">
      ${thLines}
      <line x1="${issueX.toFixed(1)}" x2="${issueX.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 3" stroke-width="1"/>
      <text x="${issueX.toFixed(1)}" y="${T + 10}" text-anchor="end" dx="-4" fill="var(--muted)" font-size="10">${isZh() ? '发布时刻' : 'Issue'}</text>
      <path d="${obsPath}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round"/>
      <line x1="${issueX.toFixed(1)}" y1="${y(cur.pm2_5).toFixed(1)}" x2="${fxX.toFixed(1)}" y2="${y(cur.reg).toFixed(1)}" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/>
      <rect x="${(fxX - 12).toFixed(1)}" y="${y(hi).toFixed(1)}" width="24" height="${Math.max(2, y(lo) - y(hi)).toFixed(1)}" rx="6" fill="var(--accent)" opacity="0.22"/>
      <line x1="${(fxX - 7).toFixed(1)}" x2="${(fxX + 7).toFixed(1)}" y1="${y(hi).toFixed(1)}" y2="${y(hi).toFixed(1)}" stroke="var(--accent)" stroke-width="1.5"/>
      <line x1="${(fxX - 7).toFixed(1)}" x2="${(fxX + 7).toFixed(1)}" y1="${y(lo).toFixed(1)}" y2="${y(lo).toFixed(1)}" stroke="var(--accent)" stroke-width="1.5"/>
      <circle cx="${fxX.toFixed(1)}" cy="${y(cur.reg).toFixed(1)}" r="5" fill="var(--accent)" stroke="#fff" stroke-width="2"/>
      <text x="${fxX.toFixed(1)}" y="${T + 10}" text-anchor="middle" fill="var(--accent)" font-size="10" font-weight="700">+3h</text>
      ${state.rpReveal ? `<circle cx="${fxX.toFixed(1)}" cy="${y(cur.target_pm25_3h).toFixed(1)}" r="5.5" fill="none" stroke="var(--l3)" stroke-width="2.5"/>` : ''}
      <text x="${L}" y="${H - 7}" fill="var(--muted)" font-size="10">${slice[0].timestamp.slice(5, 16).replace('T', ' ')}</text>
      <text x="${issueX.toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="var(--muted)" font-size="10">${cur.timestamp.slice(11, 16)}</text>
      <text x="${fxX.toFixed(1)}" y="${H - 7}" text-anchor="end" fill="var(--accent)" font-size="10" font-weight="600">${cur.valid_time.slice(11, 16)}</text>
    </svg>`;
  }

  function renderReplayMap() {
    const host = $('#rp-map-host');
    const hint = $('#rp-map-hover');
    const dict = I18N[state.lang];
    const nodes = state.rpSnapshot;
    if (!nodes) {
      host.textContent = state.rpSnapshotPending || state.rpSource?.status === 'replayLoading'
        ? dict.snapshotLoading : dict.snapshotUnavailable;
      hint.hidden = true;
      hint.textContent = '';
      return;
    }
    hint.hidden = false;
    hint.textContent = dict.rpMapHint;
    const paths = FB.landPaths || [];
    const bounds = FB.mapBounds || { lon0: 94.5, lon1: 115.5, lat0: -4.2, lat1: 7.2, w: 640, h: 360 };
    const { lon0, lon1, lat0, lat1, w, h } = bounds;
    const proj = (lon, lat) => [((lon - lon0) / (lon1 - lon0)) * w, ((lat1 - lat) / (lat1 - lat0)) * h];
    const landColor = state.theme === 'dark' ? '#172832' : '#d5e2dc', landStroke = state.theme === 'dark' ? '#2c4755' : '#9eb2aa';

    const markers = nodes.filter((n) => n.role === 'receptor' || state.rpShowAll).map((n) => {
      const [cx, cy] = proj(n.lon, n.lat), fill = n.level != null ? LEVEL_HEX[n.level] : '#64748b';
      const isRec = n.role === 'receptor', isActive = n.id === state.rpCity;
      let wind = '';
      if (Number.isFinite(n.windDirection) && Number.isFinite(n.windSpeed) && n.windSpeed >= 0.5) {
        const deg = (n.windDirection + 180) % 360;
        wind = `<g transform="translate(${cx.toFixed(1)},${cy.toFixed(1)}) rotate(${deg.toFixed(0)})">
          <line x1="0" y1="0" x2="0" y2="-16" stroke="var(--ink-2)" stroke-width="1.4" opacity="0.72"/>
          <polygon points="0,-20 -3,-14 3,-14" fill="var(--ink-2)" opacity="0.78"/></g>`;
      }
      const r = isRec ? (isActive ? 7.5 : 5.5) : 4.2;
      const ring = isActive ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="3 2"/>` : '';
      return `<g class="map-node" data-node="${n.id}" style="cursor:${isRec ? 'pointer' : 'default'}">
        ${wind}${ring}<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="#fff" stroke-width="1.4"/>
        ${isRec ? `<text x="${(cx + 10).toFixed(1)}" y="${(cy + 3).toFixed(1)}" font-size="10" font-weight="700" fill="var(--ink)">${n.id.replace('_', ' ')}</text>` : ''}
      </g>`;
    }).join('');

    host.innerHTML = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="26-node transport map">
      <g fill="${landColor}" stroke="${landStroke}" stroke-width="0.8">${paths.map((d) => `<path d="${d}"/>`).join('')}</g>${markers}</svg>`;

    host.querySelectorAll('.map-node').forEach((gEl) => {
      const n = nodes.find((x) => x.id === gEl.dataset.node);
      if (!n) return;
      const showNode = () => {
        const roleZh = { receptor: '受体', corridor: '半岛走廊', source: '上风向源区' }[n.role] || n.role;
        $('#rp-map-hover').textContent = `${n.id.replaceAll('_', ' ')} [${isZh() ? roleZh : n.role}] · PM2.5: ${n.pm != null ? `${n.pm.toFixed(1)} µg/m³ (L${n.level})` : '—'} · Wind: ${n.windSpeed != null ? `${n.windSpeed.toFixed(1)} m/s` : '—'}`;
      };
      gEl.addEventListener('pointerenter', showNode);
      gEl.addEventListener('click', () => {
        showNode();
        if (n.role === 'receptor') { $('#rp-city').value = n.id; initReplayView(); }
      });
    });
  }

  function renderBenchSection() {
    $$('[data-bench-tab]').forEach((b) => b.classList.toggle('active', b.dataset.benchTab === state.benchTab));
    $('#bench-version-note').hidden = state.benchTab !== 'main';
    const tblPanel = $('#bench-table-panel'), figPanel = $('#bench-figures-panel');
    if (state.benchTab === 'figures') {
      tblPanel.hidden = true; figPanel.hidden = false;
      const figs = state.details?.figures || [];
      figPanel.innerHTML = figs.length
        ? figs.map((f) => `<figure class="fig-card"><img src="/figures/${f}" loading="lazy" alt="${f}"><span>${f.replace('.png', '').replaceAll('_', ' ')}</span></figure>`).join('')
        : `<p style="color:var(--muted)">${isZh() ? '诊断图需通过本地预览服务提供访问。' : 'Diagnostic figures require the local preview server.'}</p>`;
      return;
    }

    tblPanel.hidden = false; figPanel.hidden = true;
    const tables = state.details?.tables || {};
    const thead = $('#bench-thead'), tbody = $('#bench-tbody');

    if (state.benchTab === 'main') {
      const rows = tables['all_models_benchmark.csv'] || [];
      thead.innerHTML = '<tr><th>Model</th><th>Macro F1 ↑</th><th>Balanced Acc ↑</th><th>High-Risk Recall ↑</th><th>MAOE ↓</th><th>Severe Jump ↓</th><th>Avg Cost ↓</th><th>Version</th></tr>';
      const fc = (v) => `<td>${Number(v).toFixed(4)}</td>`;
      tbody.innerHTML = rows.map((r) => `<tr${r.model === 'M5_val_tuned' || r.model === 'M7' ? ' class="row-highlight"' : ''}>
        <td><strong>${r.model.replaceAll('_', ' ')}</strong></td>${fc(r.Macro_F1)}${fc(r.Balanced_Accuracy)}
        ${fc(r.High_Risk_Recall)}${fc(r.MAOE)}${fc(r.Severe_Jumping_Error_Rate)}${fc(r.Avg_Asymmetric_Cost)}
        <td><span class="ver-tag ${r.result_version === 'pre_qc' ? 'pre' : ''}">${r.result_version} · ${r.feature_set}</span></td></tr>`).join('');
    } else if (state.benchTab === 'loso') {
      const rows = tables['loso_results.csv'] || [];
      thead.innerHTML = '<tr><th>Station</th><th>Role</th><th>n</th><th>High-Risk n</th><th>Macro F1</th><th>High-Risk Recall</th><th>MAOE</th><th>Avg Cost</th></tr>';
      tbody.innerHTML = rows.map((r) => `<tr${r.role === 'receptor' ? ' class="row-highlight"' : ''}>
        <td><strong>${r.station_id.replaceAll('_', ' ')}</strong></td><td>${r.role}</td><td>${r.n_samples}</td><td>${r.n_high_risk}</td>
        <td>${Number(r.Macro_F1).toFixed(4)}</td><td>${r.High_Risk_Recall != null ? Number(r.High_Risk_Recall).toFixed(4) : '—'}</td>
        <td>${Number(r.MAOE).toFixed(4)}</td><td>${Number(r.Avg_Asymmetric_Cost).toFixed(4)}</td></tr>`).join('');
    } else if (state.benchTab === 'seasonal') {
      const rows = tables['seasonal_metrics.csv'] || [];
      thead.innerHTML = '<tr><th>Model</th><th>Season (2026)</th><th>n</th><th>High-Risk n</th><th>Macro F1</th><th>High-Risk Recall</th><th>MAOE</th><th>Avg Cost</th></tr>';
      tbody.innerHTML = rows.map((r) => `<tr>
        <td><strong>${r.model}</strong></td><td>${r.season}</td><td>${r.n_samples}</td><td>${r.n_high_risk}</td>
        <td>${Number(r.Macro_F1).toFixed(4)}</td><td>${Number(r.High_Risk_Recall).toFixed(4)}</td>
        <td>${Number(r.MAOE).toFixed(4)}</td><td>${Number(r.Avg_Asymmetric_Cost).toFixed(4)}</td></tr>`).join('');
    }
  }

  function exportCsv() {
    const r = state.rpRows[state.rpIdx]; if (!r) return;
    const ruleCol = { M5_val_tuned: 'pred_m5_tuned', M5_fixed: 'pred_m5_fixed', M6: 'pred_m6', M7: 'pred_m7' }[state.rpRule];
    const begin = Date.parse(r.timestamp + '+08:00') - 72 * 3600000;
    const fields = ['timestamp', 'valid_time', 'pm2_5', 'reg', ruleCol, 'cal_lo', 'cal_hi', 'y_true', 'target_pm25_3h'];
    const slice = state.rpRows.slice(0, state.rpIdx + 1).filter((p) => Date.parse(p.timestamp + '+08:00') >= begin);
    const csv = [fields.join(','), ...slice.map((p) => fields.map((k) => p[k] ?? '').join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `HazeGuard_${state.rpCity}_${r.timestamp.slice(0, 13).replaceAll(':', '-')}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ------------------------------------------------------------------ 9. VIEW SWITCHING & EVENTS
  function openMalaysiaDialog({ refresh = false } = {}) {
    const dlg = $('#malaysia-dialog');
    if (!dlg) return;
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    renderMalaysiaView();
    loadMalaysia({ force: refresh });
  }

  function switchView(view) {
    state.view = view === 'replay' ? 'replay' : 'live';
    $('#view-live').hidden = state.view !== 'live';
    $('#view-replay').hidden = state.view !== 'replay';
    $$('.mode-btn').forEach((b) => {
      const act = b.dataset.view === state.view;
      b.classList.toggle('active', act);
      b.setAttribute('aria-selected', String(act));
    });
    if (state.view === 'live') requestAnimationFrame(() => state.leafletMap?.invalidateSize());
    if (state.view === 'replay' && (!state.rpRows.length || state.rpSource?.sample)) initReplayView();
  }

  function wireEvents() {
    $$('.mode-btn').forEach((b) => { b.onclick = () => switchView(b.dataset.view); });
    $('#brand-home').onclick = (e) => { e.preventDefault(); switchView('live'); };

    $('#btn-lang').onclick = () => {
      state.lang = isZh() ? 'en' : 'zh';
      try { localStorage.setItem('hg-redesign-lang', state.lang); } catch (_) {}
      applyLang(); renderLiveView();
      if ($('#malaysia-dialog')?.open) renderMalaysiaView();
      if (state.rpRows.length) renderNotableMoments();
      if (state.view === 'replay') {
        renderReplayStatus();
        if (state.rpRows.length) renderReplayFrame({ refreshSnapshot: false });
        else renderReplayMap();
      }
    };
    $('#btn-theme').onclick = () => applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    $('#btn-motion').onclick = () => applyMotion(!state.motion);
    $('#btn-skip-veil').onclick = () => hideLoadingVeil(state.veilToken, { immediate: true });
    $('#btn-refresh').onclick = () => { loadLive({ force: true }); if ($('#malaysia-dialog')?.open) loadMalaysia({ force: true }); };
    $('#btn-retry-live').onclick = () => loadLive({ force: true });

    $('#place-search').addEventListener('input', performSearch);
    $('#place-search').addEventListener('keydown', (e) => { if (e.key === 'Escape') $('#search-results').hidden = true; if (e.key === 'Enter') $('#search-results').querySelector('button')?.click(); });
    document.addEventListener('click', (e) => { if (!e.target.closest('.search-wrap')) $('#search-results').hidden = true; });
    $('#btn-locate').onclick = locateUser;
    $('#btn-clear-geo').onclick = () => { state.userLoc = null; $('#geo-notice').hidden = true; paintLiveMap(); };

    $('#live-departure').onchange = () => {
      state.departureOffset = Number($('#live-departure').value);
      state.cursor = state.departureOffset;
      renderLiveView();
    };
    $('#btn-toggle-compare').onclick = () => { state.compareOpen = !state.compareOpen; renderCompare(); paintLiveMap(); };
    $('#compare-dest').onchange = () => { state.compareDest = $('#compare-dest').value; renderCompare(); paintLiveMap(); };

    $$('.region-card').forEach((b) => { b.onclick = () => selectPlace(b.dataset.area); });
    $$('[data-map-jump]').forEach((b) => { b.onclick = () => selectPlace(b.dataset.mapJump); });
    $('#btn-map-zin').onclick = () => state.leafletMap?.zoomIn();
    $('#btn-map-zout').onclick = () => state.leafletMap?.zoomOut();
    $('#btn-map-fit').onclick = () => fitLeafletBounds(true);
    $$('[data-map-time]').forEach((b) => { b.onclick = () => { state.mapTimeMode = b.dataset.mapTime; paintLiveMap(); }; });
    $$('.pill-tab').forEach((b) => { b.onclick = () => { state.persona = b.dataset.persona; renderHeroCard(); }; });

    const dlg = $('#bounds-dialog');
    $('#btn-open-bounds').onclick = () => dlg.showModal();
    $('#btn-close-bounds').onclick = () => dlg.close();
    dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };

    const myDlg = $('#malaysia-dialog');
    $('#btn-open-malaysia').onclick = () => openMalaysiaDialog();
    $('#btn-open-malaysia-geo').onclick = () => openMalaysiaDialog();
    $('#btn-close-malaysia').onclick = () => myDlg.close();
    myDlg.onclick = (e) => { if (e.target === myDlg) myDlg.close(); };

    $('#rp-city').onchange = () => initReplayView();
    $('#rp-split').onchange = () => initReplayView();
    $('#rp-retry').onclick = () => initReplayView();
    $('#rp-rule').onchange = () => { state.rpRule = $('#rp-rule').value; renderNotableMoments(); renderReplayFrame(); };
    $('#rp-date').onchange = () => {
      const day = $('#rp-date').value;
      const current = state.rpRows[state.rpIdx];
      if (!current) return;
      const sameHour = state.rpRows.findIndex((r) => r.timestamp === day + current.timestamp.slice(10));
      const idx = sameHour >= 0 ? sameHour : state.rpRows.findIndex((r) => day && r.timestamp.startsWith(day));
      if (idx < 0) { syncDateAndHours(current); return; }
      state.rpIdx = idx;
      renderReplayFrame();
    };
    $('#rp-hour-select').onchange = () => { state.rpIdx = Number($('#rp-hour-select').value); renderReplayFrame(); };
    $('#rp-prev').onclick = () => { if (state.rpIdx > 0) { state.rpIdx -= 1; renderReplayFrame(); } };
    $('#rp-next').onclick = () => { if (state.rpIdx < state.rpRows.length - 1) { state.rpIdx += 1; renderReplayFrame(); } };
    $('#rp-show-all-nodes').onchange = () => { state.rpShowAll = $('#rp-show-all-nodes').checked; renderReplayMap(); };
    $('#rp-reveal-btn').onclick = () => { state.rpReveal = !state.rpReveal; renderReplayFrame(); };
    $('#btn-export-csv').onclick = exportCsv;
    $$('[data-bench-tab]').forEach((b) => { b.onclick = () => { state.benchTab = b.dataset.benchTab; renderBenchSection(); }; });

    $('#rp-play').onclick = () => {
      state.rpPlaying = !state.rpPlaying;
      syncPlayButton();
      clearInterval(state.rpTimer);
      if (state.rpPlaying) {
        state.rpTimer = setInterval(() => {
          if (state.rpIdx < state.rpRows.length - 1) { state.rpIdx += 1; renderReplayFrame(); }
          else pauseReplay();
        }, 1200);
      }
    };

    window.matchMedia('(max-width: 640px)').addEventListener?.('change', () => { if (state.live) renderLiveChart(); });
  }

  function boot() {
    const q = new URLSearchParams(window.location.search);
    let savedMotion = null;
    try {
      const sl = localStorage.getItem('hg-redesign-lang'); if (sl === 'zh' || sl === 'en') state.lang = sl;
      const st = localStorage.getItem('hg-redesign-theme'); if (st === 'light' || st === 'dark') state.theme = st;
      savedMotion = localStorage.getItem('hg-redesign-motion');
    } catch (_) {}
    if (q.get('lang') === 'en' || q.get('lang') === 'zh') state.lang = q.get('lang');
    if (q.get('theme') === 'dark' || q.get('theme') === 'light') state.theme = q.get('theme');

    // 地图瓦片只是背景纹理，补上 alt 与 presentation，避免读屏念出文件名
    new MutationObserver((records) => {
      records.forEach((rec) => rec.addedNodes.forEach((node) => {
        if (node.nodeType === 1 && node.classList && node.classList.contains('leaflet-tile')) {
          node.setAttribute('alt', '');
          node.setAttribute('role', 'presentation');
        }
      }));
    }).observe(document.body, { childList: true, subtree: true });

    applyTheme(state.theme); applyLang(); wireEvents();
    applyMotion(savedMotion ? savedMotion === 'on' : !reducedMotion());
    showLoadingVeil('boot');
    const enter = $('#btn-skip-veil');
    const background = $$('.skip-link, .topbar, #main-content, .site-footer');
    background.forEach(el => { el.inert = true; });
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';
    function onEnter(event) {
      if (event.key !== 'Enter' || event.isComposing || event.repeat ||
          event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      enter.click();
    }
    document.addEventListener('keydown', onEnter);
    enter.addEventListener('click', () => {
      document.removeEventListener('keydown', onEnter);
      root.style.overflow = previousOverflow;
      background.forEach(el => { el.inert = false; });
      if (q.get('view') === 'malaysia') openMalaysiaDialog();
    }, { once: true });
    enter.focus({ preventScroll: true });
    initLiveMap(); loadLive();
    if (q.get('view') === 'replay') switchView('replay');
    setInterval(() => { if (!document.hidden && state.view === 'live') loadLive(); }, 5 * 60 * 1000);
  }

  boot();

  // 主屏应用：只有 https 或 localhost 才能注册（http://内网IP 会被浏览器拒绝）。
  // 注册失败不影响页面本身，只是不能离线打开。
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
})();
