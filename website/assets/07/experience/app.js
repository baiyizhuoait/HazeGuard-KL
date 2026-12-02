/* HazeGuard-KL / Member 7. Presentation only; saved predictions stay unchanged. */
"use strict";
const $ = (id) => document.getElementById(id);
const S = { lang: document.documentElement.lang === "en" ? "en" : "zh", city: "KL_City", split: "test",
  rule: "M5_val_tuned", mode: "current", index: 0, rows: [], audience: "daily", destination: "Port_Klang",
  page: "explore", playing: false, motion: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  unsupported: null, comparison: false, snapshot: [], dismissed: new Set(), userLocation: null };
const cities = {
  KL_City: { name: "Kuala Lumpur", zhName: "吉隆坡", code: "KUL", zh: "城市中心", en: "The city centre", intro: "进入吉隆坡", story: ["建筑与绿意之间，是我们每天出发的地方。", "Between the skyline and the green, a place to begin your day."] },
  Port_Klang: { name: "Port Klang", zhName: "巴生港", code: "PKG", zh: "港口与海岸", en: "The port & the coast", intro: "进入巴生港", story: ["从海岸到港区，关注同一片天空下的空气变化。", "From coast to harbour, another view of the air we share."] },
  Sepang: { name: "Sepang", zhName: "雪邦", code: "SEP", zh: "城市南部", en: "The southern region", intro: "进入雪邦", story: ["向城市南部出发，给接下来的安排多一份参考。", "Head south with a little more perspective for the hours ahead."] }
};
// Campus point of interest in Bandar Sunsuria, Sepang. Values use the existing regional series.
const campus = { lat: 2.832704, lon: 101.702764 };
const campusName = () => L("厦门大学马来西亚分校", "Xiamen University Malaysia");
const campusNote = () => L("雪邦区域参考 · 校园暂无独立监测或预测", "Sepang regional reference · no campus-specific readings or forecast");
const regionFor = id => id === "XMUM" ? "Sepang" : id;
const params = new URLSearchParams(location.search);
const requestedPlace = params.get("place");
const routePlace = requestedPlace === "XMUM" || Object.hasOwn(cities, requestedPlace) ? requestedPlace : null;
const colors = ["#418f79", "#b59b4f", "#cc8655", "#b95e59"];
const ruleColumns = { M5_val_tuned: "pred_m5_tuned", M5_fixed: "pred_m5_fixed", M6: "pred_m6", M7: "pred_m7" };
const cache = new Map();
let boot, map, tiles, markerGroup, locationMarker, destinationMarker, timer, toastTimer, snapshotSeq = 0, citySelectionSeq = 0;
let introCity = "KL_City", traveling = false, finished = false, mapReady = false, introEpoch = 0;
const L = (zh, en) => S.lang === "zh" ? zh : en;
const icon = (name) => window.feather?.icons[name]?.toSvg({ width: 16, height: 16, "stroke-width": 1.7, "aria-hidden": "true" }) || "";
const icons = () => window.feather?.replace({ "aria-hidden": "true" });
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const number = (v, digits = 1) => Number.isFinite(v) ? v.toFixed(digits) : "—";
const levelOf = (v) => v == null ? null : boot.thresholds.filter((cut) => v >= cut).length;
const levelName = (k) => k == null ? L("暂无数据", "Unavailable") : `L${k} · ${L(["低风险", "中等", "高风险", "很高风险"][k], ["Low", "Moderate", "High", "Very high"][k])}`;
const row = () => S.rows[S.index];
const timeLabel = (t) => t ? t.slice(0, 16).replace("T", " ") : "—";
function toast(message) { $("toast").textContent = message; $("toast").hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $("toast").hidden = true, 5500); }
async function api(path) {
  const response = await fetch(path, { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw Error([data.error, data.recovery].filter(Boolean).join(" "));
  return data;
}
async function series(city = S.city, split = S.split) {
  city = regionFor(city);
  const key = `${city}/${split}`;
  if (!cache.has(key)) cache.set(key, api(`/api/series?node=${encodeURIComponent(city)}&split=${split}`).then(d => d.rows.map(values => Object.fromEntries(d.fields.map((f, i) => [f, values[i]])))).catch(error => { cache.delete(key); throw error; }));
  return cache.get(key);
}
function stopPlayback() { S.playing = false; clearTimeout(timer); $("play").innerHTML = icon("play"); $("play").setAttribute("aria-label", L("播放历史回放", "Play historical replay")); }
function refreshText() {
  document.documentElement.lang = S.lang === "zh" ? "zh-CN" : "en";
  document.querySelectorAll("[data-zh][data-en]").forEach(el => el.textContent = el.dataset[S.lang]);
  $("place-search").placeholder = L("想了解哪里的空气？", "Where would you like to explore?");
  $("place-search").setAttribute("aria-label", L("搜索支持的地点", "Search supported places"));
  $("motion").title = S.motion ? L("关闭动效", "Reduce motion") : L("开启动效", "Enable motion");
  $("motion").setAttribute("aria-label", $("motion").title);
  $("motion").setAttribute("aria-pressed", String(S.motion));
  $("intro-again").title = L("城市开场", "City introduction");
  $("step-back").disabled = S.index <= Number($("time-slider").min);
  $("step-forward").disabled = S.index >= Number($("time-slider").max);
  $("skip-intro").innerHTML = L("直接进入地图", "Skip to map") + " " + icon("arrow-up-right");
  $("enter-city").innerHTML = L(cities[introCity].intro, `Explore ${cities[introCity].name}`) + " " + icon("arrow-up-right");
  $("version-note").textContent = L(`当前历史实验：${boot.version.commit ? "QC 重评版 · " + boot.version.commit.slice(0, 7) : "原冻结版"}。数据截止 ${boot.version.periodEnd?.slice(0,10)}。特征指纹：`, `Historical experiment: ${boot.version.label}, ${boot.version.commit?.slice(0,7) || "local"}. Through ${boot.version.periodEnd?.slice(0,10)}. Feature fingerprint: `) + boot.version.featureHash.slice(0, 12) + "…";
  document.querySelector(".wind-key").hidden=S.mode!=="current";
  $("legend-title").textContent = S.mode === "current" ? L("所选时刻空气等级", "Issue-time levels") : L("三小时预测 · 仅三受体", "+3h forecast · 3 receptors");
  document.querySelector(".archive-pill b").textContent = S.page === "latest" ? L("外部 CAMS 预报", "External CAMS") : S.page === "explore" ? L("历史回放", "Historical replay") : L("项目资料", "Project evidence");
  $("version-button").innerHTML = (S.page === "latest" ? "CAMS / latest" : boot.version.commit ? "QC / " + boot.version.commit.slice(0,7) : "Historical / v1") + " " + icon("info");
}
function showPage(name) {
  $("city-journal").hidden = name !== "explore";
  S.page = name;
  window.syncCityPanorama?.();
  $("version-button").innerHTML = (name === "latest" ? "CAMS / latest" : boot.version.commit ? "QC / " + boot.version.commit.slice(0,7) : "Historical / v1") + " " + icon("info");
  document.querySelector(".archive-pill b").textContent = name === "latest" ? L("外部 CAMS 预报", "External CAMS") : name === "explore" ? L("历史回放", "Historical replay") : L("项目资料", "Project evidence");
  if (name !== "about") releaseOrbit?.();
  if (name === "latest") window.refreshLiveAir?.();
  else if (name === "explore") renderCard();
  document.querySelectorAll(".page").forEach(el => { const active = el.id === `${name}-page`; el.classList.toggle("active", active); el.hidden = !active; });
  syncLandmarkCovers();
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.page === name));
  if (name === "explore") { requestAnimationFrame(() => { map?.invalidateSize(); drawTrend(); }); }
  else { stopPlayback(); window.scrollTo({ top: 0, behavior: S.motion ? "smooth" : "instant" }); }
}
async function selectCity(place, { keepTime = true, displayName = null, fly = true } = {}) {
  const city = regionFor(place);
  stopPlayback();
  const selectionSeq = ++citySelectionSeq;
  const wanted = keepTime && row() ? row().timestamp : boot.defaultTime;
  $("place-card").setAttribute("aria-busy", "true");
  try {
    const rows = await series(city);
    if (selectionSeq !== citySelectionSeq) return;
    if (locationMarker && map) {map.removeLayer(locationMarker); locationMarker=null;}
    S.place = place; S.city = city; window.renderLiveAir?.(); S.unsupported = null; S.displayName = displayName;
    S.rows = rows;
    let idx = rows.findIndex(r => r.timestamp === wanted);
    if (idx < 0) {
      idx = Math.max(0, rows.findIndex(r => r.timestamp >= wanted));
      if (idx === 0 && wanted > rows.at(-1).timestamp) idx = rows.length - 1;
      if (keepTime && wanted !== boot.defaultTime) toast(L("该区域此时无保存预测，已切换到最近的可用时刻。", "No saved forecast for that issue time; switched to the nearest available hour."));
    }
    S.index = idx;
    const n = place === "XMUM" ? campus : boot.cities.find(n => n.id === city);
    if (map && fly) {
      const point = map.project([n.lat, n.lon], 11);
      const mobile = innerWidth <= 760;
      point.x += mobile ? 0 : 190;
      point.y += mobile ? 15 : 65;
      map.flyTo(map.unproject(point, 11), 11, { animate: S.motion, duration: 1.1 });
    }
    document.querySelectorAll("[data-city]").forEach(b => b.classList.toggle("active", b.dataset.city === place));
    $("time-slider").max = rows.length - 1;
    $("replay-date").min = rows[0].timestamp.slice(0, 10); $("replay-date").max = rows.at(-1).timestamp.slice(0, 10);
    $("timeline-start").textContent = rows[0].timestamp.slice(0, 10); $("timeline-end").textContent = rows.at(-1).timestamp.slice(0, 10);
    render();
  } catch (err) { toast(err.message); } finally { if (selectionSeq === citySelectionSeq) $("place-card").removeAttribute("aria-busy"); }
}
function setIndex(value, fromPlayback = false) {
  if (!fromPlayback) stopPlayback();
  const previous = row(), previousIndex = S.index;
  S.index = Math.max(0, Math.min(S.rows.length - 1, Number(value)));
  const elapsed = previous && Math.abs(Date.parse(row().timestamp + "+08:00") - Date.parse(previous.timestamp + "+08:00"));
  const gap = elapsed > Math.abs(S.index - previousIndex) * 3600000;
  $("gap-note").textContent = gap ? L("已跳过无预测的小时", "Skipped hours without forecasts") : "";
  render();
}
function showReplayTime(sample) {
  const issue = sample.timestamp.slice(11,16), valid = sample.valid_time.slice(11,16);
  const nextDay = sample.valid_time.slice(0,10) !== sample.timestamp.slice(0,10);
  $("replay-hour").value = issue;
  $("time-slider").setAttribute("aria-valuetext",timeLabel(sample.timestamp)+" MYT");
  $("time-relationship").textContent = L("发布 ","Issued ")+issue+" → "+L("有效 ","valid ")+(nextDay ? L("次日 ","next day ") : "")+valid;
}
function render() {
  const r = row(); if (!r) return;
  const day=r.timestamp.slice(0,10),slider=$("time-slider");
  let begin=S.index,end=S.index;
  while(begin>0 && S.rows[begin-1].timestamp.startsWith(day))begin--;
  while(end+1<S.rows.length && S.rows[end+1].timestamp.startsWith(day))end++;
  slider.min=begin;slider.max=end;slider.disabled=begin===end;
  $("timeline-start").textContent=S.rows[begin].timestamp.slice(11,16);
  $("timeline-end").textContent=S.rows[end].timestamp.slice(11,16);
  $("play").disabled=begin===end;
  slider.value = S.index; $("replay-date").value = day;
  showReplayTime(r);
  refreshText(); renderCard(); renderJournal(); drawTrend(); refreshSnapshot(); if (S.comparison) renderComparison();
}
function renderCard() {
  const r = row(); if (!r) return;
  const c = cities[S.city];
  $("city-name").textContent = S.place === "XMUM" ? campusName() : S.displayName || c.name;
  $("city-subtitle").textContent = S.place === "XMUM" ? campusNote() : L(`${c.zh} · 关联 ${S.city}`, `${c.en} · ${S.city}`);
  $("place-code").textContent = S.place === "XMUM" ? "XMUM" : c.code;
  const campusContext = S.place === "XMUM" || routePlace === "XMUM";
  $("campus-reference").hidden = !(campusContext && (S.unsupported || S.place === "XMUM"));
  $("return-campus").hidden = !S.unsupported;
  $("campus-reading").hidden = !(S.unsupported && S.city==="Sepang");
  $("campus-reading").textContent=L("发布时刻 ","At issue time ")+number(r.pm2_5)+" µg/m³ · +3h "+number(r.reg)+" µg/m³";
  const pic=$("replay-activity-art");
  function hideActivityArt(){
    pic.hidden=true;delete pic.dataset.requested;delete pic.dataset.shown;
    pic.getAnimations().forEach(a=>a.cancel());
  }
  if (S.unsupported) {
    hideActivityArt();
    $("place-code").textContent = "—";
    $("city-name").textContent = L("所选地点", "Selected location");
    $("city-subtitle").textContent = S.unsupported.label;
    $("change-summary").textContent = L("当前地点未核实数据覆盖。", "Data coverage is unverified at this location."); $("current-pm").textContent = "—"; $("current-level").textContent = L("覆盖未核实", "Coverage unverified");
    $("forecast-pm").textContent = "—"; $("forecast-level").textContent = L("暂无预测", "No forecast");
    $("trend").textContent = "—"; $("care-copy").textContent = L("请手动选择三个支持区域之一，查看配套的历史数据。", "Choose one of the three supported regions to view its saved historical data.");
    $("interval-copy").textContent = L("尚未核实该位置所对应的格点，未使用最近节点替代。", "The grid association is unverified. No nearest-node forecast has been substituted.");
    $("probability-copy").textContent = ""; $("node-scale").textContent = ""; $("actual-copy").textContent = L("该位置暂无配套结果。", "No matching outcome for this location.");
    $("risk-notice").hidden = true; document.body.dataset.risk = "0"; return;
  }
  const current = levelOf(r.pm2_5), forecast = r[ruleColumns[S.rule]], active = S.mode === "current" ? current : forecast;
  if (S.page === "explore") document.body.dataset.risk = active ?? 0;
  $("place-card").style.setProperty("--risk", colors[current ?? 0]);
  $("place-card").style.setProperty("--forecast-risk", colors[forecast]);
  $("current-pm").textContent = number(r.pm2_5); $("current-level").textContent = levelName(current);
  $("forecast-pm").textContent = number(r.reg); $("forecast-level").textContent = levelName(forecast);
  const delta = r.reg - r.pm2_5;
  $("change-summary").textContent = L(`当前${levelName(current)} → 三小时后${levelName(forecast)}。${forecast > current ? "为接下来的出行多留一份关注。" : forecast < current ? "预测等级降低，出发前仍可再核对。" : "预测等级保持，安排从容一些。"}`, `Now ${levelName(current)} → +3h ${levelName(forecast)}. ${forecast > current ? "Give your next outing a little extra care." : forecast < current ? "A lower forecast level; check again before heading out." : "The forecast stays in the same level."}`);
  $("trend").innerHTML = icon(delta > 0 ? "trending-up" : delta < 0 ? "trending-down" : "minus") + `<span>${delta > 0 ? "+" : ""}${number(delta)}</span>`;
  $("trend").title = L("M5 浓度预测与当前浓度之差", "M5 concentration forecast minus issue-time concentration");
  const advice = boot.advice[S.lang]?.[forecast] || ["", ""];
  const context = S.audience === "family" ? L("带孩子出发，为休息与行程调整留些余地。", "With children, leave room for rest and changes of plan. ")
    : S.audience === "elders" ? L("与长者同行，先商量活动节奏与个人需要。", "With older adults, consider personal needs and a comfortable pace. ")
    : S.audience === "school" ? L("为集体活动预留调整空间。", "Leave room to adjust group activities. ")
    : S.audience === "outdoor" ? L("出发前，留意活动强度与休息安排。", "Before heading out, consider exertion and breaks. ") : "";
  if(Number.isInteger(forecast) && forecast>=0 && forecast<4){
    const companions=S.audience==="elders";
    const choices=companions ? outingPairs.elders[forecast]
      : S.audience==="family" ? [["familywalk"],["familywalk","puzzle"],["puzzle"],["puzzle"]][forecast]
      : [["tennis","cycle","run"],["cycle","stroll"],["swim","gym"],["rest","stretch"]][forecast];
    const activity=choices[activityChoice(r.valid_time,S.city,S.audience,choices.length)];
    const [zh,en,tipZh,tipEn]=companions ? liveActivities[activity] : outings[activity].slice(1);
    const src=companions ? "activities/films/"+liveActivities[activity][4]+".jpg"
      : "activities/"+activity+(activityArt.has(activity)?"":"-cool")+".webp";
    pic.hidden=false;
    changeActivityVisual(pic,activity,src,()=>{pic.src=src;pic.alt=L(zh,en);});
    if(pic.dataset.shown===activity)pic.alt=L(zh,en);
    $("care-copy").textContent=L(tipZh,tipEn);
  } else {hideActivityArt();$("care-copy").textContent = context + advice[S.audience === "daily" ? 0 : 1];}
  const bundle = boot.interval, key = bundle.version === "adaptive" ? "overall" : "calibrated";
  if (bundle.version && r.cal_lo != null) {
    const stats = bundle.metrics.test[key], byNode = bundle.metrics.test.by_node[S.city];
    const nodeStats = bundle.version === "adaptive" ? byNode : byNode.calibrated;
    $("interval-copy").textContent = L(
      `M5 ${bundle.version === "adaptive" ? "自适应" : "固定宽度"}区间 ${number(r.cal_lo)}–${number(r.cal_hi)} µg/m³。目标覆盖 90%；历史测试总体 ${(stats.PICP * 100).toFixed(1)}%，本区域 ${(nodeStats.PICP * 100).toFixed(1)}%。不保证单次预测或未来覆盖率。`,
      `M5 ${bundle.version} interval ${number(r.cal_lo)}–${number(r.cal_hi)} µg/m³. Target 90%; historical test coverage ${(stats.PICP * 100).toFixed(1)}% overall, ${(nodeStats.PICP * 100).toFixed(1)}% at this node. No individual or future guarantee.`);
  } else $("interval-copy").textContent = L("无配套校准区间。原始树间离散范围不能作为可靠置信区间。", "No matching calibrated interval. Raw tree spread is not a reliable confidence interval.");
  $("probability-copy").textContent = L("M6 四级概率（沿用 pre-QC 模型，与 QC 重训 M5 来源不同）：", "M6 class probabilities (pre-QC model, separate from QC-refitted M5 concentration): ") + [0, 1, 2, 3].map(k => `L${k} ${(r[`p${k}`] * 100).toFixed(1)}%`).join(" · ");
  $("node-scale").textContent = L(`判定规则 ${S.rule}。CAMS 区域模式数据（约 45 km 原生尺度）；位置标记是采样坐标，未经核实的格点边界不作覆盖承诺。`, `Decision rule ${S.rule}. CAMS regional model data (~45 km native scale); markers are sampling coordinates, not verified coverage boundaries.`);
  $("actual-copy").textContent = L(`在 ${timeLabel(r.valid_time)}，保存的实际结果为 ${number(r.target_pm25_3h)} µg/m³，${levelName(r.y_true)}。这是回放中已经知道的 CAMS 结果。`, `At ${timeLabel(r.valid_time)}, the saved CAMS outcome was ${number(r.target_pm25_3h)} µg/m³, ${levelName(r.y_true)}. Revealed retrospectively.`);
  $("valid-time").textContent = L(`预测有效于 ${timeLabel(r.valid_time)} · MYT`, `Forecast valid ${timeLabel(r.valid_time)} · MYT`);
  const alertCurrent = S.mode === "current" && current >= 2;
  const alertLevel = alertCurrent ? current : forecast;
  const noticeKey = `${S.city}/${S.rule}/${S.mode}/${r.timestamp}`;
  $("risk-notice").hidden = alertLevel < 2 || S.dismissed.has(noticeKey);
  $("risk-notice").style.setProperty("--alert-risk", colors[alertLevel]);
  $("risk-notice-text").textContent = alertCurrent
    ? L(`所选时刻达到${current === 3 ? "很高" : "高"}风险 · ${r.timestamp.slice(11, 16)} MYT`, `${current === 3 ? "Very high" : "High"} risk at issue time · ${r.timestamp.slice(11, 16)} MYT`)
    : L(`三小时后的预测达到${forecast === 3 ? "很高" : "高"}风险 · ${r.valid_time.slice(11, 16)} MYT`, `${forecast === 3 ? "Very high" : "High"} risk forecast for ${r.valid_time.slice(11, 16)} MYT`);
}
function drawTrend(index = S.index) {
  const entries = S.unsupported ? [] : S.rows.slice(Math.max(0,index-23), index+1);
  forecastCurve("archive-curve", entries.map(r => ({time:Date.parse(r.valid_time+"+08:00"),pm:r.reg})),
    L("历史回放 · M5 三小时预测，按预测有效时刻排列","Replay · M5 three-hour forecasts by valid time"), entries.length-1, S.city);
}
function fitRegions(animate = true) {
  if (!map) return;
  const mobile = innerWidth <= 760;
  map.fitBounds(boot.cities.map(n => [n.lat, n.lon]), {
    paddingTopLeft: mobile ? [95, 155] : [160, 185],
    paddingBottomRight: mobile ? [70, 70] : [445, 205],
    maxZoom: 11, animate: animate && S.motion, duration: 1
  });
}
function initMap() {
  if (!window.L) { $("map-notice").hidden = false; $("map-notice").textContent = L("地图组件不可用，仍可通过地点按钮查看完整数据。", "Map unavailable. Region shortcuts and data remain available."); return; }
  map = window.L.map("map", { zoomControl: false, attributionControl: true, minZoom: 8, maxZoom: 14, preferCanvas: true }).setView([3.08, 101.68], 11);
  tiles = window.L.tileLayer("tiles/{z}/{x}/{y}.png", { minNativeZoom: 9, maxNativeZoom: 11, minZoom: 8, maxZoom: 14,
    attribution: 'Tiles © Esri — Esri, HERE, Garmin, © OpenStreetMap contributors' }).addTo(map);
  window.L.tileLayer("labels/{z}/{x}/{y}.png", { minNativeZoom: 9, maxNativeZoom: 11, minZoom: 8, maxZoom: 14, opacity: .72 }).addTo(map);
  fitRegions(false);
  let tileErrors = 0;
  tiles.on("tileerror", () => { tileErrors++; if (tileErrors >= 3) { $("map-notice").hidden = false; $("map-notice").textContent = L("已超出本地底图范围，数据仍可用；点击归位查看大吉隆坡。", "Outside the bundled map area. Data remains available; recenter on Greater KL."); } });
  window.L.marker([campus.lat, campus.lon], { title: "Xiamen University Malaysia (XMUM)", zIndexOffset: 800,
    icon: window.L.divIcon({className: "campus-pin", html: "<span>◆ XMUM</span>", iconSize:[76,28], iconAnchor:[4,40]})
  }).addTo(map).on("click", () => selectCity("XMUM"));
  markerGroup = window.L.layerGroup().addTo(map);
  map.on("click", e => {
    S.unsupported = { label: `${e.latlng.lat.toFixed(4)}° N, ${e.latlng.lng.toFixed(4)}° E` };
    if (locationMarker) map.removeLayer(locationMarker);
    locationMarker = window.L.circleMarker(e.latlng, { radius: 7, color: "#3b7ba5", weight: 2, fillOpacity: .2 }).addTo(map);
    stopPlayback(); renderCard(); drawTrend(); paintMarkers(); if (S.comparison) renderComparison();
    toast(L("此位置的格点关联尚未核实。请选择 KL、Port Klang 或 Sepang 查看预测。", "Grid association is unverified. Select KL, Port Klang or Sepang for forecasts."));
  });
  map.on("moveend zoomend", () => { mapReady = true; }); mapReady = true;
}
async function refreshSnapshot() {
  const r = row(); if (!r) return;
  const snapshotKey = `${r.timestamp}/${S.mode}/${S.rule}`;
  const seq = ++snapshotSeq;
  if (S.snapshotKey === snapshotKey) { $("map").classList.remove("updating-snapshot"); paintMarkers(); renderJournal(); return; }
  $("map").classList.add("updating-snapshot");
  try {
    const snapshot = await api(`/api/snapshot?time=${encodeURIComponent(r.timestamp)}&mode=${S.mode}&rule=${S.rule}`);
    if (seq !== snapshotSeq) return;
    $("map").classList.remove("updating-snapshot");
    window.paintReplayAreas?.(snapshot);
    S.snapshot = snapshot; S.snapshotKey = snapshotKey; paintMarkers(); renderJournal();
  } catch (err) { if (seq === snapshotSeq) toast(L("地图数据暂不可用：", "Map data unavailable: ") + err.message); }
}
function paintMarkers() {
  if (!map || !markerGroup) return;
  markerGroup.clearLayers();
  const context = $("network-context").checked;
  for (const node of S.snapshot) {
    if (node.role !== "receptor" && !context) continue;
    const color = node.level == null ? "#9da9a7" : colors[node.level];
    if (Number.isFinite(node.windDirection) && node.windSpeed>0 && S.mode==="current") {
      const to=(node.windDirection+180)%360;
      window.L.marker([node.lat,node.lon],{interactive:false,keyboard:false,
        icon:window.L.divIcon({className:"wind-glyph",html:`<span style="transform:rotate(${to}deg)">↑</span>`,iconSize:[22,22],iconAnchor:[11,43]})}).addTo(markerGroup);
    }
    if (node.role === "receptor") {
      const label = `<div class="node-label ${S.city === node.id && !S.unsupported ? "selected" : ""}" style="--node-color:${color}"><span class="dot"></span>${esc(cities[node.id].name)}<span class="pin-value">${number(node.pm, 0)}</span><small>${node.level == null ? "—" : `L${node.level}`}</small></div>`;
      const marker = window.L.marker([node.lat, node.lon], { icon: window.L.divIcon({ html: label, className: "city-marker", iconSize: [180, 36], iconAnchor: [90, 18] }), keyboard: true, title: cities[node.id].name, zIndexOffset: S.city === node.id ? 500 : 100 }).addTo(markerGroup);
      marker.on("click", () => selectCity(node.id));
    } else {
      const marker = window.L.circleMarker([node.lat, node.lon], { radius: 5, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: .85 }).addTo(markerGroup);
      marker.bindTooltip(`${esc(node.id.replaceAll("_", " "))}<br>${S.mode === "current" ? `${number(node.pm)} µg/m³ · ${levelName(node.level)}` : L("暂无三小时预测", "No three-hour forecast")}`);
      marker.on("click", () => toast(L("此节点用于区域背景展示，暂无三小时预测。", "This is a context node without a three-hour forecast.")));
    }
  }
  if (destinationMarker) map.removeLayer(destinationMarker);
  if (S.comparison && S.destination !== S.city) {
    const d = S.destination === "XMUM" ? campus : boot.cities.find(n => n.id === S.destination);
    destinationMarker = window.L.circleMarker([d.lat, d.lon], { radius: 23, weight: 1.5, color: "#5993b1", fillOpacity: .035, dashArray: "3 5", interactive: false }).addTo(map);
  }
}
async function renderComparison() {
  const wanted = row().timestamp, destination = S.destination;
  try {
    const data = await series(regionFor(destination)), match = data.find(r => r.timestamp === wanted);
    if (destination !== S.destination || wanted !== row().timestamp || !S.comparison) return;
    if (S.unsupported) { $("comparison-copy").textContent = L("当前位置覆盖未核实，请先手动选择支持区域。", "Current-location coverage is unverified. Select a supported origin region first."); return; }
    if (regionFor(destination) === S.city) { $("comparison-copy").textContent = L("两地使用同一区域数据，没有独立的空气差异。", "Both places use the same regional data; no independent air-quality difference."); return; }
    if (!match) { $("comparison-copy").textContent = L("目的地在此时刻暂无配套预测。", "No matching destination forecast for this issue time."); return; }
    const origin = row(), diff = match.reg - origin.reg;
    $("comparison-copy").textContent = L(`${(destination === "XMUM" ? campusName()+" (Sepang)" : cities[destination].name)}：当前 ${number(match.pm2_5)} µg/m³，三小时后 ${levelName(match[ruleColumns[S.rule]])}。M5 预测浓度比所选区域${diff >= 0 ? "高" : "低"} ${number(Math.abs(diff))} µg/m³。`, `${(destination === "XMUM" ? campusName()+" (Sepang)" : cities[destination].name)}: now ${number(match.pm2_5)} µg/m³; +3h ${levelName(match[ruleColumns[S.rule]])}. M5 forecast is ${number(Math.abs(diff))} µg/m³ ${diff >= 0 ? "higher" : "lower"} than the selected origin.`);
    paintMarkers();
  } catch (err) { $("comparison-copy").textContent = err.message; }
}
function performSearch() {
  const query = $("place-search").value.trim().toLowerCase();
  if (!query) { $("search-results").hidden = true; return; }
  const results = [];
  const aliases = { KL_City: ["吉隆坡", "kl", "市中心"], Port_Klang: ["巴生港", "港口"], Sepang: ["雪邦", "布城"] };
  for (const node of boot.cities) {
    const names = [cities[node.id].name, ...node.members.map(s => s.replaceAll("_", " ")), ...aliases[node.id]];
    const matched = names.find(n => n.toLowerCase().includes(query));
    if (matched) results.push({ id: node.id, label: matched });
  }
  if (["xmum","xiamen university malaysia","厦门大学马来西亚分校","厦大马校","厦大"].some(name => name.includes(query))) results.push({id:"XMUM",label:campusName()});
  const container = $("search-results"); container.hidden = false; container.replaceChildren();
  if (!results.length) { const p = document.createElement("p"); p.textContent = L("暂无已核实的区域关联。支持吉隆坡、巴生港和雪邦；不会自动使用远处节点。", "No verified regional association. Search Kuala Lumpur, Port Klang or Sepang; no distant node is substituted."); container.append(p); return; }
  for (const result of results) {
    const button = document.createElement("button"); button.innerHTML = `<span>${esc(result.label)}</span><small>${esc(cities[regionFor(result.id)].name)} · ${L("区域数据", "Regional data")}</small>`;
    button.onclick = () => { container.hidden = true; $("place-search").value = ""; selectCity(result.id, { displayName: result.label === cities[regionFor(result.id)].name ? null : result.label }); };
    container.append(button);
  }
}
function locate() {
  if (!navigator.geolocation) return toast(L("此浏览器不支持定位，请手动选择区域。", "Location is unavailable; choose a region manually."));
  $("locate").disabled = true;
  navigator.geolocation.getCurrentPosition(position => {
    $("locate").disabled = false;
    const { latitude, longitude } = position.coords;
    S.userLocation = { lat: latitude, lon: longitude }; S.unsupported = { label: L("你的设备位置 · 格点覆盖未核实", "Your device location · grid coverage unverified") };
    if (map) {
      if (locationMarker) map.removeLayer(locationMarker);
      locationMarker = window.L.circleMarker([latitude, longitude], { radius: 7, weight: 2, color: "#477ea1", fillOpacity: .25 }).addTo(map).bindTooltip(L("我的位置", "My location"));
      const inView = latitude > 2.4 && latitude < 3.6 && longitude > 100.9 && longitude < 102.2;
      if (inView) map.panTo([latitude, longitude], { animate: S.motion });
      else toast(L("你的位置在本地地图支持范围之外。可手动选择三个区域查看数据。", "Your position is outside the bundled map area. Choose one of the three regions for data."));
    }
    renderCard(); drawTrend(); if (S.comparison) renderComparison();
    toast(L("已取得位置。真实格点边界尚未核实，请手动选择对应的支持区域。", "Location obtained. Grid boundaries are unverified; choose a supported region manually."));
  }, error => { $("locate").disabled = false; toast(L(error.code === 1 ? "你未允许定位，仍可搜索或手动选择区域。" : "暂时无法取得位置，仍可搜索或手动选择区域。", "Location unavailable or declined. Search or select a region manually.")); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
}
function jumpToDate() {
  const date = $("replay-date").value, hour = $("replay-hour").value.slice(0, 2);
  if (!date || !hour) return;
  const wanted = `${date}T${hour}:00:00`, exact = S.rows.findIndex(r => r.timestamp === wanted);
  if (exact >= 0) setIndex(exact);
  else if (S.rows.some(r=>r.timestamp.startsWith(date))) {
    const nearby=S.rows.reduce((best,r,i)=>r.timestamp.startsWith(date) && (best<0 || Math.abs(Number(r.timestamp.slice(11,13))-Number(hour))<Math.abs(Number(S.rows[best].timestamp.slice(11,13))-Number(hour)))?i:best,-1);
    setIndex(nearby);toast(L("已选该日最近的可用小时。","Showing the nearest available hour on this date."));
  }
  else { toast(L("此小时没有保存的预测，请选择其他时刻。", "No saved prediction for this hour. Please choose another time.")); render(); }
}
function playTick() {
  if (!S.playing) return;
  if (S.index >= Number($("time-slider").max)) return stopPlayback();
  setIndex(S.index + 1, true);
  timer = setTimeout(playTick, 1100);
}
function exportCSV() {
  const r = row(), begin = Date.parse(r.timestamp + "+08:00") - 72 * 3600000;
  const fields = ["timestamp", "valid_time", "pm2_5", "reg", ruleColumns[S.rule], "cal_lo", "cal_hi", "y_true"];
  const records = S.rows.slice(0, S.index + 1).filter(p => Date.parse(p.timestamp + "+08:00") >= begin);
  const csv = [fields.join(","), ...records.map(p => fields.map(k => p[k] ?? "").join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a"); a.href = url; a.download = `HazeGuard_${S.city}_${r.timestamp.slice(0, 13).replaceAll(":", "-")}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let momentsKey = "";
function renderJournal() {
  const r=row();if(!r)return;
  $("journal-time").textContent=`${timeLabel(r.timestamp)} MYT · ${S.mode === "current" ? L("所选时刻","At issue time") : L("三小时预测","+3h forecast")}`;
  const ready=S.snapshotKey===`${r.timestamp}/${S.mode}/${S.rule}`;
  $("city-glance").innerHTML=[[S.city,cities[S.city]]].map(([id,c])=>{
    const n=ready?S.snapshot.find(n=>n.id===id):null;
    return `<button class="glance-card ${S.city===id&&!S.unsupported?"selected":""}" data-glance="${id}"><img src="posters/${id}.jpg" alt="${esc(c.name)} · Google Earth"><div><span class="eyebrow">${c.code} / ${esc(L(c.zh,c.en))}</span><h3>${c.name}</h3><p>${esc(L(...c.story))}</p><div class="glance-reading"><span>${n?number(n.pm):"—"}<small>µg/m³</small></span><b style="color:${colors[n?.level]||"#73898d"}">${n?levelName(n.level):L("等待配套数据","Awaiting data")}</b>${icon("arrow-up-right")}</div></div></button>`;
  }).join("");
  document.querySelectorAll("[data-glance]").forEach(b=>b.onclick=()=>{selectCity(S.place || b.dataset.glance);$("explore-page").scrollIntoView({behavior:S.motion?"smooth":"auto"});});
  const key=`${S.city}/${S.split}/${S.rule}/${S.lang}`;
  if(momentsKey===key)return;momentsKey=key;
  const column=ruleColumns[S.rule],valid=S.rows.map((r,i)=>({r,i,d:r.reg-r.pm2_5})).filter(x=>Number.isFinite(x.d));
  const unused=new Set();
  const definitions=[
    {zh:"预测上升的一刻",en:"A forecast rise",desc:L("按预测浓度与发布时刻浓度之差排序。","Ranked by forecast minus issue-time concentration."),score:x=>x.d,accept:x=>x.d>0},
    {zh:"预测回落的一刻",en:"A forecast easing",desc:L("观察预测回落，实际结果仍保持折叠。","Explore a forecast decrease; outcomes remain concealed."),score:x=>-x.d,accept:x=>x.d<0},
    {zh:"高预测等级的一刻",en:"A higher forecast level",desc:L("按当前规则的预测等级、再按预测浓度排序。","Ranked by selected-rule level, then forecast concentration."),score:x=>x.r[column]*10000+x.r.reg,accept:x=>true}
  ];
  $("replay-moments").innerHTML=definitions.map((d,i)=>{
    const x=valid.filter(x=>!unused.has(x.i)&&d.accept(x)).reduce((best,x)=>!best||d.score(x)>d.score(best)?x:best,null);
    if(!x)return `<article class="moment-card"><span>0${i+1}</span><h3>${L(d.zh,d.en)}</h3><p>${L("本时段暂无对应记录。","No matching record in this period.")}</p></article>`;
    unused.add(x.i);
    const reading = i === 2 ? `${levelName(x.r[column])} <small>· ${number(x.r.reg)} µg/m³ / M5</small>` : `${x.d>0?"+":""}${number(x.d)} <small>µg/m³ · M5</small>`;
    return `<button class="moment-card" data-moment="${x.i}"><span>0${i+1} / ${timeLabel(x.r.timestamp)} MYT</span><h3>${L(d.zh,d.en)} ${icon("arrow-up-right")}</h3><strong>${reading}</strong><p>${d.desc}</p></button>`;
  }).join("");
  document.querySelectorAll("[data-moment]").forEach(b=>b.onclick=()=>{S.unsupported=null;setIndex(Number(b.dataset.moment));$("explore-page").scrollIntoView({behavior:S.motion?"smooth":"auto"});});
}

function buildCityStories() {
  $("city-stories").innerHTML = Object.entries(cities).map(([id, c]) => `<article class="city-story">${landmarkMarkup(id)}<div><span class="eyebrow">${c.code} / GREATER KL</span><h2>${c.name}</h2><p>${esc(L(...c.story))}</p><button data-story-city="${id}">${L("探索这个区域", "Explore this region")} ${icon("arrow-up-right")}</button></div></article>`).join("");
  $("city-stories").insertAdjacentHTML("beforeend",`<article class="city-story">${landmarkMarkup("XMUM")}<div><h2>${campusName()}</h2><p>${campusNote()}</p><button data-story-city="XMUM">${L("查看校园","Explore campus")} ↗</button></div></article>`);
  bindLandmarks();
  document.querySelectorAll("[data-story-city]").forEach(b => b.onclick = () => {
    location.assign("atlas.html?place="+encodeURIComponent(b.dataset.storyCity)+"&view=replay");
  });
}
function setIntroCity(id) {
  if (traveling) return;
  introCity = id;
  const city = boot.cities.find(c => c.id === id), video = $("portal-video");
  video.pause(); video.poster = `posters/${id}.jpg`;
  if (city.video) video.src = city.video; else video.removeAttribute("src");
  $("portal-city").textContent = `${["KL_City", "Port_Klang", "Sepang"].indexOf(id) + 1}`.padStart(2, "0") + " / " + cities[id].name.toUpperCase();
  document.querySelectorAll("[data-intro-city]").forEach(b => b.classList.toggle("active", b.dataset.introCity === id));
  $("travel-status").textContent = L("选择一座城市，开始探索", "Choose a city. Take a closer look.");
  refreshText();
}
function showIntro() {
  introEpoch++;
  stopPlayback(); finished = false; traveling = false;
  $("intro").hidden = false; $("intro").classList.remove("leaving", "traveling", "arriving"); $("app").inert = true;
  document.body.style.overflow = "hidden"; setIntroCity(routePlace ? regionFor(routePlace) : S.city);
}
async function finishIntro() {
  if (finished) return;
  const epoch = introEpoch;
  finished = true; traveling = false; $("portal-video").pause();
  $("intro").classList.add("leaving"); $("app").classList.add("ready"); $("app").inert = false;
  document.body.style.overflow = ""; sessionStorage.setItem("hg-intro-seen", "1");
  await selectCity(routePlace === "XMUM" ? routePlace : introCity, { fly: false });
  setTimeout(() => { if (epoch !== introEpoch) return; $("intro").hidden = true; $("intro").classList.remove("traveling"); map?.invalidateSize(); drawTrend(); }, S.motion ? 800 : 0);
}
async function travel() {
  if (traveling) return;
  const video = $("portal-video"), city = boot.cities.find(c => c.id === introCity);
  if (!city.video) { toast(L("该城市视频缺失，直接进入地图。", "City video missing; opening the map.")); return finishIntro(); }
  traveling = true; $("intro").classList.add("traveling"); video.currentTime = 0; video.playbackRate = Number.isFinite(video.duration) ? Math.max(.5, video.duration / 4.25) : 2;
  video.onloadedmetadata = () => { if (traveling) video.playbackRate = Math.max(.5, video.duration / 4.25); };
  $("travel-status").textContent = L("正在进入城市…", "Arriving in the city…");
  video.onended = () => { $("intro").classList.add("arriving"); finishIntro(); };
  // Ease the apparent flight speed at departure and arrival; preserve source frames.
  const easeFlight = () => {
    if (!traveling || finished) return;
    if (Number.isFinite(video.duration) && video.duration > 0) {
      const progress = Math.max(0, Math.min(1, video.currentTime / video.duration));
      video.playbackRate = Math.max(.5, video.duration / 4.25 * (.8 + .4 * Math.sin(Math.PI * progress)));
    }
    requestAnimationFrame(easeFlight);
  };
  requestAnimationFrame(easeFlight);
  video.onerror = () => { toast(L("视频无法播放，已进入地图。", "Video unavailable; opening the map.")); finishIntro(); };
  try { await video.play(); } catch {
    traveling = false; $("intro").classList.remove("traveling");
    $("travel-status").textContent = L("点击画面播放飞入影片", "Press the image to play the flight");
  }
}
// Decorative air sculpture. This is not a wind or pollutant-dispersion simulation.
function startAir() {
  const canvas = $("intro-air"), ctx = canvas.getContext("2d"), ambient = $("ambient-air"), ac = ambient.getContext("2d");
  let width, height, last = 0, points = [], pointer = {x:-999,y:-999,dx:0,dy:0}, energy = 0;
  function resize() {
    width = innerWidth; height = innerHeight;
    const d = Math.min(devicePixelRatio, 1.5);
    for (const [c,context] of [[canvas,ctx],[ambient,ac]]) { c.width=width*d;c.height=height*d;context.setTransform(d,0,0,d,0,0); }
    points = createAirPoints(width);
    drawTrend();
  }
  resize(); addEventListener("resize",resize);
  addEventListener("pointermove",e=>{
    pointer.dx = pointer.x < 0 ? 0 : Math.max(-30,Math.min(30,e.clientX-pointer.x));
    pointer.dy = pointer.y < 0 ? 0 : Math.max(-30,Math.min(30,e.clientY-pointer.y));
    pointer.x=e.clientX;pointer.y=e.clientY;energy=Math.min(1,energy+.2);
    if (S.motion && !traveling && !$("intro").hidden && matchMedia("(pointer:fine)").matches)
      $("portal").style.transform=`perspective(1400px) rotateY(${(e.clientX/width-.5)*3}deg) rotateX(${(.5-e.clientY/height)*2}deg)`;
  },{passive:true});
  document.addEventListener("pointerleave",()=>{pointer.x=-999;pointer.y=-999;});
  function ribbons(context,w,h,t,mapLayer=false) {
    const risk=Number(document.body.dataset.risk||0),rgb=risk>=2 ? (risk===3?"142,116,144":"184,143,96") : "77,160,168";
    for(let j=0;j<5;j++) {
      context.beginPath();
      const center=h*(.22+j*.155);
      for(let i=0;i<=55;i++) {
        const x=w*i/55, y=center+Math.sin(i*.075+t*.00017+j*.9)*h*.10+Math.cos(i*.13-t*.00012+j)*h*.035;
        i?context.lineTo(x,y):context.moveTo(x,y);
      }
      for(let i=55;i>=0;i--) {const x=w*i/55;context.lineTo(x,center+Math.sin(i*.075+t*.00017+j*.9)*h*.10+Math.cos(i*.13-t*.00012+j)*h*.035+35+Math.sin(i*.09+t*.00022)*22);}
      context.closePath();const g=context.createLinearGradient(0,center-60,w,center+60);g.addColorStop(0,`rgba(${rgb},0)`);g.addColorStop(.45,`rgba(${rgb},${mapLayer?.055:.10})`);g.addColorStop(.7,`rgba(${rgb},${mapLayer?.09:.15})`);g.addColorStop(1,`rgba(${rgb},0)`);context.fillStyle=g;context.fill();
      context.strokeStyle=`rgba(${rgb},${mapLayer?.08:.11})`;context.lineWidth=.65;context.stroke();
    }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if(!S.motion||document.hidden||t-last<32)return;
    const dt=Math.min(2,(t-last)/33||1);last=t;
    if(!$("intro").hidden) {
      ctx.clearRect(0,0,width,height);
      drawAirField(ctx,width,height,points,pointer,t,dt);
      energy*=.94;pointer.dx*=.8;pointer.dy*=.8;
    }
    ac.clearRect(0,0,width,height);
    if($("intro").hidden)ribbons(ac,width,height,t);
  }
  requestAnimationFrame(frame);
}

function bind() {
  $("return-campus").onclick=()=>selectCity("XMUM");
  document.querySelectorAll("[data-page]").forEach(b => b.onclick = () => showPage(b.dataset.page));
  document.querySelectorAll("[data-city]").forEach(b => b.onclick = () => selectCity(b.dataset.city));
  document.querySelectorAll("[data-mode]").forEach(b => b.onclick = () => { S.mode = b.dataset.mode; document.querySelectorAll("[data-mode]").forEach(el => el.classList.toggle("active", el === b)); render(); });
  document.querySelectorAll("[data-audience]").forEach(b => b.onclick = () => { S.audience = b.dataset.audience; document.querySelectorAll("[data-audience]").forEach(el => el.classList.toggle("active", el === b)); renderCard(); });
  document.querySelectorAll("[data-intro-city]").forEach(b => b.onclick = () => setIntroCity(b.dataset.introCity));
  document.querySelectorAll("[data-flight]").forEach(b => b.onclick = () => { showIntro(); setIntroCity(b.dataset.flight); travel(); });

  $("enter-city").onclick = travel; $("portal").onclick = travel; $("skip-intro").onclick = () => { showPage("explore"); finishIntro(); };
  $("intro-again").onclick = showIntro; $("home-brand").onclick = e => { e.preventDefault(); showPage("explore"); };
  document.addEventListener("hg-language-change", () => {
    S.lang = document.documentElement.lang === "en" ? "en" : "zh";
    if (routePlace === "XMUM") document.title = campusName() + " · HazeGuard KL";
    refreshText(); buildCityStories(); render(); window.renderLiveAir?.();
  });
  $("motion").onclick = () => { S.motion = !S.motion; document.body.classList.toggle("motion-off", !S.motion); refreshText(); };
  $("place-search").addEventListener("input", performSearch);
  $("place-search").addEventListener("keydown", e => { if (e.key === "Escape") $("search-results").hidden = true; if (e.key === "Enter") $("search-results").querySelector("button")?.click(); });
  document.addEventListener("click", e => { if (!e.target.closest(".search-area")) $("search-results").hidden = true; });
  $("locate").onclick = locate;
  $("compare-toggle").onclick = () => { S.comparison = !S.comparison; $("comparison").hidden = !S.comparison; $("compare-toggle").setAttribute("aria-pressed", String(S.comparison)); if (S.comparison) renderComparison(); else paintMarkers(); };
  $("destination").onchange = () => { S.destination = $("destination").value; renderComparison(); };
  $("dismiss-notice").onclick = () => { S.dismissed.add(`${S.city}/${S.rule}/${S.mode}/${row().timestamp}`); $("risk-notice").hidden = true; };
  let scrubFrame=0;
  const slider=$("time-slider");
  slider.oninput=()=>{
    if(S.playing)stopPlayback();
    if(scrubFrame)return;
    scrubFrame=requestAnimationFrame(()=>{
      scrubFrame=0;
      const index=Number(slider.value),sample=S.rows[index];
      if(!sample)return;
      showReplayTime(sample);
      drawTrend(index);
    });
  };
  slider.onchange=()=>{
    cancelAnimationFrame(scrubFrame);scrubFrame=0;
    setIndex(slider.value);
  };
  $("step-back").onclick = () => setIndex(S.index - 1); $("step-forward").onclick = () => setIndex(S.index + 1);
  $("play").onclick = () => { if (S.playing) return stopPlayback(); if(S.index===Number(slider.max))setIndex(Number(slider.min)); S.playing = true; $("play").innerHTML = icon("pause"); $("play").setAttribute("aria-label", L("暂停回放", "Pause replay")); timer = setTimeout(playTick, 1100); };
  $("replay-date").onchange = jumpToDate; $("replay-hour").onchange = jumpToDate;
  $("settings-toggle").onclick = () => { $("advanced-settings").hidden = !$("advanced-settings").hidden; };
  $("split").onchange = () => { S.split = $("split").value; selectCity(S.place || S.city); };
  $("rule").onchange = () => { S.rule = $("rule").value; render(); };
  $("network-context").onchange = () => { paintMarkers(); if ($("network-context").checked) toast(L("另外 23 个节点用于背景展示，三小时预测仅覆盖三个受体。", "The other 23 nodes provide context; +3h forecasts cover only three receptors.")); };
  $("export-csv").onclick = exportCSV;
  $("zoom-in").onclick = () => map?.zoomIn(); $("zoom-out").onclick = () => map?.zoomOut();
  $("recenter").onclick = () => { $("map-notice").hidden = true; fitRegions(); };
  $("version-button").onclick = () => showPage("about");
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopPlayback(); });
}
async function main() {
  if (!routePlace && !["about","replay"].includes(params.get("view"))) { location.replace("places.html"); return; }
  if (routePlace) {
    const name = routePlace === "XMUM" ? campusName() : cities[routePlace].name;
    document.title = name + " · HazeGuard KL";
    document.querySelector(".intro-cities").hidden = true;
    const title = document.querySelector(".intro-copy h1");
    title.dataset.zh = name;
    title.dataset.en = routePlace === "XMUM" ? "Xiamen University Malaysia" : name;
    if (routePlace === "XMUM") title.dataset.zh = "厦门大学马来西亚分校";
  }
  icons();
  try {
    boot = await api("/api/bootstrap");
    document.body.classList.toggle("motion-off", !S.motion);
    S.lang = document.documentElement.lang === "en" ? "en" : "zh";
    bind(); initMap(); refreshText(); buildCityStories();
    await selectCity(routePlace || S.city, { keepTime: false, fly: false });
    $("loading-screen").hidden = true;
    startAir();
    if (params.get("view")==="about"){
      $("intro").hidden=true; $("app").inert=false; $("app").classList.add("ready");
      finished=true; showPage("about"); return;
    }
    if (new URLSearchParams(location.search).get("view") !== "replay") showPage("latest");
    if (routePlace === "XMUM") { introCity = "Sepang"; await finishIntro(); }
    else if (routePlace) {
      showIntro();
      if (S.motion) travel();
    }
    else if ((!new URLSearchParams(location.search).has("intro") && sessionStorage.getItem("hg-intro-seen") === "1") || !S.motion) { finished = false; finishIntro(); }
    else showIntro();
  } catch (err) {
    $("loading-screen").hidden = true; $("intro").hidden = true;
    $("fatal").hidden = false; $("fatal").innerHTML = `<h1>暂时无法读取配套数据</h1><p>${esc(err.message)}</p><p>请恢复同一历史实验的预测、指标与数据文件。网页不会自动重新训练模型。</p><button onclick="location.reload()">重新检查 / Retry</button>`;
  }
}
main();
