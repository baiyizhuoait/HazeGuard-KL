/* 一屏看懂：现在多少、未来一天怎么走、今天该怎么安排、这个数有多可信。
   只读 /api/live 与 /api/bootstrap，全部计算在浏览器里做完，不改任何数据。 */
(() => {
  'use strict';

  const AREAS = [
    { id: 'KL_City', zh: '吉隆坡', en: 'Kuala Lumpur' },
    { id: 'Port_Klang', zh: '巴生港', en: 'Port Klang' },
    { id: 'Sepang', zh: '雪邦', en: 'Sepang' },
  ];
  const LEVEL = {
    zh: ['低', '中等', '偏高', '很高'],
    en: ['Low', 'Moderate', 'High', 'Very high'],
  };
  const PERSONAS = [
    { id: 'general', zh: '一般成人', en: 'Adults', offset: 0, kind: 'general',
      whyZh: '健康成人对短时波动耐受较好，主要看峰值会不会打乱当天的安排。',
      whyEn: 'Healthy adults tolerate short swings; the question is whether the peak disrupts the day.' },
    { id: 'sensitive', zh: '儿童 · 孕妇 · 老人', en: 'Children, pregnant, 65+', offset: 0, kind: 'sensitive',
      whyZh: '儿童的肺还在发育，老人与孕妇的心肺储备较低，同样浓度下风险更高。',
      whyEn: 'Children still developing lungs, and older or pregnant people with less reserve, take more risk at the same level.' },
    { id: 'condition', zh: '哮喘 · 心肺疾病', en: 'Asthma, heart or lung disease', offset: 1, kind: 'sensitive',
      whyZh: '气道反应阈值更低，症状往往比浓度数字更早出现，这里按高一级来提示。',
      whyEn: 'Airway response kicks in earlier than the number suggests, so this view reads one level higher.' },
    { id: 'outdoor', zh: '户外工作者', en: 'Outdoor workers', offset: 0, kind: 'general', extra: true,
      whyZh: '连续数小时的累计暴露远高于通勤，时长和强度比单次读数更重要。',
      whyEn: 'Cumulative exposure over hours matters more than any single reading.' },
  ];
  const WEEKDAYS = { zh: ['日', '一', '二', '三', '四', '五', '六'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // 页面里写死的中文，切英文时一并换掉，避免半中半英
  const STATIC = {
    zh: {
      skip: '跳到内容',
      brand: '大吉隆坡空气',
      nowLabel: 'PM2.5 · 现在',
      compareHint: '同一份区域预报',
      s1: '这个数字是什么，不是什么',
      s2: '为什么和官方 API 对不上',
      more: '进入完整实验回放（历史时段、模型规则、区间与解释）↗',
      footA: 'AIT201 · HazeGuard-KL',
      footB: '数据：<a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noopener">Open-Meteo / CAMS</a> · 地图与历史来自项目冻结产物',
      whoHint: '同一天，不同的人',
      trustTitle: '它有多准',
      fineprint: '以上为按浓度等级给出的通用提示，不构成医疗建议；有症状请就医，用药请遵医嘱。',
    },
    en: {
      skip: 'Skip to content',
      brand: 'Greater KL air',
      nowLabel: 'PM2.5 · now',
      compareHint: 'Same regional forecast',
      s1: 'What this number is, and is not',
      s2: 'Why it differs from the official API',
      more: 'Open the full experiment replay (history, model rules, intervals) ↗',
      footA: 'AIT201 · HazeGuard-KL',
      footB: 'Data: <a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noopener">Open-Meteo / CAMS</a> · maps and history from the project release',
      whoHint: 'Same day, different people',
      trustTitle: 'How accurate is it',
      fineprint: 'General guidance by concentration band, not medical advice. See a doctor if symptoms appear, and follow prescriptions.',
    },
  };

  const TEXT = {
    zh: {
      title: '大吉隆坡空气 · 现在',
      loading: '正在读取…',
      fresh: (t) => `更新于 ${t} · 每 30 分钟刷新`,
      cached: (m) => `缓存数据 · 最后更新 ${m} 分钟前`,
      stale: '数据偏旧，仅供参考',
      now: 'PM2.5 · 现在',
      next: '3 小时后',
      stamp: (t) => `发布时刻 ${t}（马来西亚时间）· CAMS 区域模式，约 45 km 网格`,
      curve: '未来 24 小时',
      curveHint: '拖滑块，或直接在曲线上划',
      nowLabelShort: '现在',
      deltaUp: (d) => `比现在高 ${d}`,
      deltaDown: (d) => `比现在低 ${d}`,
      deltaFlat: '与现在接近',
      scrubNow: '现在',
      scrub6: '+6 小时',
      scrub12: '+12 小时',
      scrub18: '+18 小时',
      scrub24: '+24 小时',
      compare: '三个区域',
      then: (v, lv) => `3 小时后 ${v} · L${lv}`,
      up: (d) => `↑ 比现在高 ${d}`,
      down: (d) => `↓ 比现在低 ${d}`,
      flat: '与现在接近',
      errorTitle: '暂时取不到实时预报',
      errorHint: '可能是网络或上游服务不可用。可以重试，或直接查官方站点数据。',
      retry: '重试',
      official: '查官方 APIMS 站点数据 ↗',
      missing: '—',
      peak: '峰值',
      mean24: '24 小时均值',
      over35: '超过 35 的小时',
      best: '最适合开窗',
      worst: '最不适合',
      bestDay: '最适合外出',
      bestNight: '夜间最干净',
      bandLabel: '最佳时段',
      hoursUnit: (n) => `/ ${n} 小时`,
      winValue: (v, lv) => `均值 ${v} · L${lv}`,
      winNoGood: '没有干净窗口',
      windowsNote: (v, lv) => {
        if (lv === 0) return `最佳时段均值 ${v}（L0），开窗通风、晾衣、户外活动都可以安排在这一段。`;
        if (lv === 1) return `最佳时段均值 ${v}（L1）；敏感人群缩短户外时间即可，不必整天不出门。`;
        return `全天最低也有 ${v}（L${lv}），已经越过 35，建议把活动改到室内。`;
      },
      compareNote: (hi, lo, gap) => `${hi} 比 ${lo} 高 ${gap}，同一小时里三个区域的差别可以这么大：海陆风、港口与机场排放都算在内，45 公里的格点分辨不出来。`,
      who: '谁要格外小心',
      personaNextUp: (clock, lv) => `3 小时后（${clock}）升到 L${lv} ${LEVEL.zh[lv]}，建议在此之前收好衣物、关窗。`,
      personaNextDown: (clock, lv) => `3 小时后（${clock}）回落到 L${lv} ${LEVEL.zh[lv]}，可以等一等再出门。`,
      personaNextFlat: (lv) => `3 小时内等级不变（L${lv} ${LEVEL.zh[lv]}）。`,
      personaOutdoorExtra: '把重体力段挪到上面的最佳窗口；其余时间每 60 分钟进室内休息 15 分钟。',
      ledgerTitle: '这个数字从哪来',
      dist: '格点距离',
      scaleK: '原生分辨率',
      ageK: '抓取距今',
      distValue: (km) => `约 ${km} km`,
      ageValue: (m) => `${m} 分钟前`,
      ledgerNote: (area, km, scale, ref) => `你看到的${area}数值，取自离该区域约 ${km} km 的 CAMS 格点，代表约 ${scale} km 范围的平均；格点中心与发布时刻（${ref}）都不是你家楼下的观测。`,
      trustHint: '本项目 M5 模型 · 2026 测试段',
      picp: '90% 区间实际覆盖',
      mpiw: '平均区间宽度',
      picpSub: (n) => `${n} 条测试记录`,
      trustNote: (p, w, n) => `名义 90% 的区间，在本区 ${n} 条测试记录里实际覆盖 ${p}%：大约每 ${(100 / Math.max(1, 100 - p)).toFixed(1)} 次有 1 次真值落在区间外。区间平均宽度 ${w} µg/m³，所以单小时读数适合判断“大概哪一档”，不适合当作精确值。`,
      trustBoundary: '这是本项目 M5 模型的历史成绩，衡量的是模型自身的不确定度；上方的实时数字来自 CAMS，两套系统不能互相背书。',
      tipTitle: (d, clock) => `${d} ${clock}`,
      tipLevel: (lv) => `L${lv} ${LEVEL.zh[lv]}`,
      tipAria: (d, clock, v, lv) => `${d} ${clock}，${v} 微克每立方米，${LEVEL.zh[lv]}`,
    },
    en: {
      title: 'Greater KL air · now',
      loading: 'Loading…',
      fresh: (t) => `Updated ${t} · refreshes every 30 min`,
      cached: (m) => `Cached data · ${m} min old`,
      stale: 'Older data, read with care',
      now: 'PM2.5 · now',
      next: 'In 3 hours',
      stamp: (t) => `Issued ${t} (Malaysia time) · CAMS regional model, ~45 km grid`,
      curve: 'Next 24 hours',
      curveHint: 'Drag the slider, or swipe the line',
      nowLabelShort: 'Now',
      deltaUp: (d) => `${d} above now`,
      deltaDown: (d) => `${d} below now`,
      deltaFlat: 'Close to now',
      scrubNow: 'now',
      scrub6: '+6 h',
      scrub12: '+12 h',
      scrub18: '+18 h',
      scrub24: '+24 h',
      compare: 'Three areas',
      then: (v, lv) => `in 3 h ${v} · L${lv}`,
      up: (d) => `↑ ${d} above now`,
      down: (d) => `↓ ${d} below now`,
      flat: 'Close to now',
      errorTitle: 'Live forecast is unavailable',
      errorHint: 'The network or the upstream service may be down. Retry, or check the official site.',
      retry: 'Retry',
      official: 'Official APIMS station data ↗',
      missing: '—',
      peak: 'Peak',
      mean24: '24-hour mean',
      over35: 'Hours above 35',
      best: 'Best window',
      worst: 'Worst window',
      bestDay: 'Best time outside',
      bestNight: 'Cleanest hours',
      bandLabel: 'BEST',
      hoursUnit: (n) => `of ${n} h`,
      winValue: (v, lv) => `mean ${v} · L${lv}`,
      winNoGood: 'No clean window',
      windowsNote: (v, lv) => {
        if (lv === 0) return `The best stretch averages ${v} (L0) — airing the flat, laundry and outdoor time all fit.`;
        if (lv === 1) return `The best stretch averages ${v} (L1); sensitive groups can shorten outdoor time rather than stay in all day.`;
        return `Even the best stretch averages ${v} (L${lv}), above 35 — move activities indoors.`;
      },
      compareNote: (hi, lo, gap) => `${hi} runs ${gap} above ${lo}. Sea breeze, port and airport emissions all land inside one 45 km cell, so a single grid value cannot resolve this.`,
      who: 'Who should take care',
      personaNextUp: (clock, lv) => `Rises to L${lv} ${LEVEL.en[lv]} by ${clock} — close windows and bring laundry in before then.`,
      personaNextDown: (clock, lv) => `Drops to L${lv} ${LEVEL.en[lv]} by ${clock} — worth waiting before heading out.`,
      personaNextFlat: (lv) => `Steady at L${lv} ${LEVEL.en[lv]} for the next three hours.`,
      personaOutdoorExtra: 'Move heavy tasks into the best window above; otherwise take 15 minutes indoors every hour.',
      ledgerTitle: 'Where this number comes from',
      dist: 'Grid distance',
      scaleK: 'Native scale',
      ageK: 'Fetched',
      distValue: (km) => `~${km} km`,
      ageValue: (m) => `${m} min ago`,
      ledgerNote: (area, km, scale, ref) => `The ${area} value is read from a CAMS grid cell about ${km} km away and represents a ~${scale} km average. Neither the cell centre nor the issue time (${ref}) is a measurement outside your door.`,
      trustHint: 'Team M5 model · 2026 test split',
      picp: '90% interval, actual coverage',
      mpiw: 'Mean interval width',
      picpSub: (n) => `${n} test records`,
      trustNote: (p, w, n) => `A nominal 90% interval covered ${p}% of ${n} test records here — roughly one miss in every ${(100 / Math.max(1, 100 - p)).toFixed(1)}. With a mean width of ${w} µg/m³, an hourly reading tells you the band, not the exact value.`,
      trustBoundary: 'This is the team M5 model scored historically. The live number above comes from CAMS; the two systems cannot vouch for each other.',
      tipTitle: (d, clock) => `${d} ${clock}`,
      tipLevel: (lv) => `L${lv} ${LEVEL.en[lv]}`,
      tipAria: (d, clock, v, lv) => `${d} ${clock}, ${v} micrograms per cubic metre, ${LEVEL.en[lv]}`,
    },
  };

  const $ = (sel) => document.querySelector(sel);
  const state = { live: null, boot: null, area: 'KL_City', lang: 'zh', persona: 'general', cursor: 0, pinned: false, pinnedIndex: 0, geom: null, pts: [] };

  const t = () => TEXT[state.lang];
  const areaName = (id) => (AREAS.find((a) => a.id === id) || AREAS[0])[state.lang];
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function levelOf(pm, thresholds) {
    if (pm == null || !Number.isFinite(pm)) return null;
    let level = 0;
    for (const cut of thresholds) if (pm >= cut) level += 1;
    return level;
  }

  function thresholds() {
    return (state.boot && state.boot.thresholds) || [15, 35, 55];
  }

  function fmtPm(v) {
    return v == null || !Number.isFinite(v) ? t().missing : v.toFixed(1);
  }

  function fmtClock(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return t().missing;
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  function dayLabel(d) {
    return state.lang === 'zh'
      ? `${d.getMonth() + 1}/${d.getDate()}`
      : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  }

  function fmtDateTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return t().missing;
    return state.lang === 'zh'
      ? `${dayLabel(d)} ${fmtClock(iso)}`
      : `${dayLabel(d)} ${fmtClock(iso)}`;
  }

  function minutesSince(iso) {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return null;
    return Math.max(0, Math.round((Date.now() - then) / 60000));
  }

  function regionOf(id) {
    return (state.live && state.live.regions || []).find((r) => r.id === id) || null;
  }

  // 两点球面距离（km）：用来看“格点离你多远”
  function haversine(aLat, aLon, bLat, bLon) {
    const R = 6371, rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(bLat - aLat), dLon = rad(bLon - aLon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function seriesOf(r) {
    return ((r && r.hours) || [])
      .map((h) => ({ t: new Date(h.time), v: h.pm }))
      .filter((p) => Number.isFinite(p.v) && !Number.isNaN(p.t.getTime()));
  }

  // 滑动窗口：连续 size 小时的均值，返回首尾索引与均值
  function windowsOf(pts, size) {
    const out = [];
    for (let i = 0; i + size <= pts.length; i += 1) {
      let sum = 0;
      for (let k = 0; k < size; k += 1) sum += pts[i + k].v;
      out.push({ i, j: i + size - 1, mean: sum / size });
    }
    return out;
  }

  // ------------------------------------------------------------------ render
  function renderAll() {
    applyStaticText();
    renderFreshness();
    renderHero();
    renderCurve();
    renderCompare();
    renderPersona();
    renderLedger();
    renderTrust();
  }

  function applyStaticText() {
    document.documentElement.lang = state.lang === 'zh' ? 'zh-Hans' : 'en';
    document.title = t().title;
    const bag = STATIC[state.lang] || STATIC.zh;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const value = bag[el.dataset.i18n];
      if (value) el.textContent = value;
    });
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const value = bag[el.dataset.i18nHtml];
      if (value) el.innerHTML = value;
    });
    $('#lang').textContent = state.lang === 'zh' ? 'EN' : '中文';
    $('#retry').textContent = t().retry;
    $('#official-link').textContent = t().official;
    $('#error').querySelector('h2').textContent = t().errorTitle;
    $('#error-detail').textContent = t().errorHint;
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.textContent = areaName(btn.dataset.area);
      btn.setAttribute('aria-selected', String(btn.dataset.area === state.area));
    });
    document.querySelector('#curve-heading').textContent = t().curve;
    document.querySelector('#curve-hint').textContent = t().curveHint;
    document.querySelector('#compare-heading').textContent = t().compare;
    document.querySelector('#who-heading').textContent = t().who;
    document.querySelector('#ledger-heading').textContent = t().ledgerTitle;
    document.querySelector('#trust-hint').textContent = t().trustHint;
    $('#next-when').textContent = t().next;
    [['#scrub-0', 'scrubNow'], ['#scrub-6', 'scrub6'], ['#scrub-12', 'scrub12'],
     ['#scrub-18', 'scrub18'], ['#scrub-24', 'scrub24']].forEach(([sel, key]) => {
      const el = $(sel);
      if (el) el.textContent = t()[key];
    });
    $('#k-peak').textContent = t().peak;
    $('#k-mean').textContent = t().mean24;
    $('#k-over').textContent = t().over35;
    $('#k-dist').textContent = t().dist;
    $('#k-scale').textContent = t().scaleK;
    $('#k-age').textContent = t().ageK;
    $('#k-picp').textContent = t().picp;
    $('#k-mpiw').textContent = t().mpiw;
    // 窗口的标题跟着时段变（白天/夜间），由 renderWindows 负责，这里不写死
    document.querySelectorAll('.chip').forEach((btn) => {
      const p = PERSONAS.find((x) => x.id === btn.dataset.persona);
      btn.textContent = p ? p[state.lang] : btn.textContent;
      btn.setAttribute('aria-selected', String(btn.dataset.persona === state.persona));
    });
  }

  function renderFreshness() {
    const el = $('#freshness');
    if (!state.live) {
      el.textContent = t().loading;
      return;
    }
    const minutes = minutesSince(state.live.retrievedAt);
    const clock = fmtClock(state.live.retrievedAt);
    const narrow = window.matchMedia('(max-width: 560px)').matches;
    if (state.live.status === 'fresh') {
      el.textContent = narrow
        ? (state.lang === 'zh' ? `${clock} 更新` : `Updated ${clock}`)
        : t().fresh(clock);
    } else if (state.live.status === 'cached') {
      el.textContent = t().cached(minutes == null ? '?' : minutes);
    } else {
      el.textContent = t().stale;
    }
  }

  // 数字滚动：只在非“减少动态”偏好下动；切区域时先取消上一段动画，避免两段动画抢同一个元素
  let countRaf = 0;
  function countUp(el, target) {
    if (countRaf) { cancelAnimationFrame(countRaf); countRaf = 0; }
    if (target == null || !Number.isFinite(target)) {
      el.textContent = t().missing;
      return;
    }
    if (reduced()) {
      el.textContent = target.toFixed(1);
      el.dataset.value = String(target);
      return;
    }
    const from = Number.parseFloat(el.dataset.value || 'NaN');
    el.dataset.value = String(target);
    if (!Number.isFinite(from)) {
      el.textContent = target.toFixed(1);
      return;
    }
    const start = performance.now(), span = 420;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / span);
      const eased = 1 - (1 - k) ** 3;
      el.textContent = (from + (target - from) * eased).toFixed(1);
      if (k < 1) countRaf = requestAnimationFrame(tick);
      else countRaf = 0;
    };
    countRaf = requestAnimationFrame(tick);
  }

  function renderHero() {
    const r = regionOf(state.area);
    if (!r) return;

    const now = r.current;
    const lv = r.currentLevel != null ? r.currentLevel : levelOf(now, thresholds());
    countUp($('#pm-now'), now);

    const pill = $('#level-pill');
    pill.dataset.level = String(lv ?? 0);
    pill.textContent = lv == null ? t().missing : `L${lv} · ${LEVEL[state.lang][lv]}`;

    // 标记在 0–80 的色带上；超出 55 就贴右端
    const marker = $('#scale-marker');
    const span = 80;
    const capped = Math.max(0, Math.min(now == null ? 0 : now, span));
    marker.style.left = `calc(${(capped / span) * 100}% - 1.5px)`;

    const advice = adviceFor(lv);
    $('#advice').textContent = advice.general || t().missing;

    const nextLevel = r.forecastLevel != null ? r.forecastLevel : levelOf(r.forecast, thresholds());
    $('#pm-next').textContent = fmtPm(r.forecast);
    $('#next-level').textContent = nextLevel == null ? t().missing : `L${nextLevel} · ${LEVEL[state.lang][nextLevel]}`;

    const trend = $('#next-trend');
    if (now != null && r.forecast != null && now > 0) {
      const diff = r.forecast - now;
      if (Math.abs(diff) < 1) trend.textContent = t().flat;
      else if (diff > 0) trend.textContent = t().up(`${diff.toFixed(1)} µg/m³`);
      else trend.textContent = t().down(`${Math.abs(diff).toFixed(1)} µg/m³`);
    } else {
      trend.textContent = t().missing;
    }

    $('#stamp').textContent = state.live ? t().stamp(fmtDateTime(state.live.referenceTime)) : t().missing;
  }

  function adviceFor(level) {
    const bag = (state.boot && state.boot.advice) || {};
    const lang = bag[state.lang === 'zh' ? 'zh' : 'en'] || {};
    const row = level == null ? null : lang[String(level)];
    if (!row) return { general: '', sensitive: '' };
    return { general: row[0] || '', sensitive: row[1] || '' };
  }

  function renderCompare() {
    const list = $('#compare');
    const th = thresholds();
    const rows = [];
    list.innerHTML = '';
    AREAS.forEach((area) => {
      const r = regionOf(area.id);
      if (!r) return;
      const lv = r.currentLevel != null ? r.currentLevel : levelOf(r.current, th);
      const nextLv = r.forecastLevel != null ? r.forecastLevel : levelOf(r.forecast, th);
      rows.push({ name: areaName(area.id), v: r.current });
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="dot" style="background:var(--l${lv ?? 0})"></span>
        <span class="name">${areaName(area.id)}</span>
        <span class="now">${fmtPm(r.current)}</span>
        <span class="then">${t().then(fmtPm(r.forecast), nextLv ?? 0)}</span>`;
      list.appendChild(li);
    });
    const note = $('#compare-note');
    if (rows.length >= 2) {
      const sorted = rows.filter((r) => Number.isFinite(r.v)).sort((a, b) => b.v - a.v);
      if (sorted.length >= 2) {
        note.textContent = t().compareNote(sorted[0].name, sorted[sorted.length - 1].name,
          `${(sorted[0].v - sorted[sorted.length - 1].v).toFixed(1)} µg/m³`);
      } else note.textContent = '';
    } else note.textContent = '';
  }

  // ------------------------------------------------------------------- curve
  function renderStats(pts, th) {
    if (!pts.length) return;
    let peak = pts[0];
    for (const p of pts) if (p.v > peak.v) peak = p;
    const mean = pts.reduce((s, p) => s + p.v, 0) / pts.length;
    const over = pts.filter((p) => p.v >= th[1]).length;
    $('#stat-peak').textContent = fmtPm(peak.v);
    $('#stat-peak-at').textContent = `${dayLabel(peak.t)} ${fmtClock(peak.t.toISOString())}`;
    $('#stat-mean').textContent = fmtPm(mean);
    $('#stat-over').textContent = String(over);
    $('#stat-over-unit').textContent = t().hoursUnit(pts.length);
  }

  function renderWindows(pts, th) {
    const wins = windowsOf(pts, 3);
    if (!wins.length) return;
    let best = wins[0], worst = wins[0];
    for (const w of wins) {
      if (w.mean < best.mean) best = w;
      if (w.mean > worst.mean) worst = w;
    }
    const span = (w) => `${fmtClock(pts[w.i].t.toISOString())}–${fmtClock(pts[w.j].t.toISOString())}`;
    const lvOf = (w) => levelOf(w.mean, th) ?? 0;

    const startHour = pts[best.i].t.getHours();
    const daytime = startHour >= 6 && startHour < 18;
    $('#win-best-k').textContent = daytime ? t().bestDay : t().bestNight;
    $('#win-worst-k').textContent = t().worst;
    $('#win-best-t').textContent = span(best);
    $('#win-best-v').textContent = t().winValue(best.mean.toFixed(1), lvOf(best));
    $('#win-worst-t').textContent = span(worst);
    $('#win-worst-v').textContent = t().winValue(worst.mean.toFixed(1), lvOf(worst));

    const good = lvOf(best) < 2;
    $('#win-best').dataset.good = String(good);
    $('#win-worst').dataset.good = String(lvOf(worst) <= 1);
    if (!good) $('#win-best-k').textContent = t().winNoGood;
    $('#windows-note').textContent = t().windowsNote(best.mean.toFixed(1), lvOf(best));
  }

  function renderCurve() {
    const host = $('#curve');
    const r = regionOf(state.area);
    const th = thresholds();
    const pts = seriesOf(r);
    state.pts = pts;
    state.cursor = 0;
    state.pinned = false;
    state.pinnedIndex = 0;
    $('#curve-tip').hidden = true;
    $('#curve-live').textContent = '';

    if (pts.length < 2) {
      host.innerHTML = `<p class="muted">${t().missing}</p>`;
      $('#stat-peak').textContent = t().missing;
      $('#stat-mean').textContent = t().missing;
      $('#stat-over').textContent = t().missing;
      $('#scrub').disabled = true;
      return;
    }
    $('#scrub').disabled = false;

    // 窄屏用更小的 viewBox：同样的显示宽度下，刻度与标注的绝对字号更大，不用放大镜
    const narrow = window.matchMedia('(max-width: 560px)').matches;
    const W = narrow ? 360 : 640, H = narrow ? 200 : 180;
    const L = narrow ? 30 : 32, R = narrow ? 10 : 12, T = 14, B = 24;
    const maxV = Math.max(60, Math.ceil(Math.max(...pts.map((p) => p.v)) / 10) * 10);
    const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
    const y = (v) => T + (1 - v / maxV) * (H - T - B);
    state.geom = { W, H, L, R, T, B, x, y, maxV, n: pts.length };

    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const area = `${line} L${x(pts.length - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z`;

    const bands = th.filter((v) => v < maxV).map((v) => `
      <line class="band-line" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"></line>
      <text class="band-text" x="${L - 5}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`).join('');

    // 把最佳 3 小时窗口在图上标出来
    const wins = windowsOf(pts, 3);
    let bestWin = null;
    for (const w of wins) if (!bestWin || w.mean < bestWin.mean) bestWin = w;
    const bandW = bestWin ? x(bestWin.j) - x(bestWin.i) : 0;
    const winBand = bestWin ? `
      <rect class="win-band" x="${x(bestWin.i).toFixed(1)}" y="${T}" width="${bandW.toFixed(1)}" height="${H - T - B}"></rect>
      ${bandW > 30 ? `<text class="win-label" x="${((x(bestWin.i) + x(bestWin.j)) / 2).toFixed(1)}" y="${T + 10}" text-anchor="middle">${t().bandLabel}</text>` : ''}` : '';

    const step = Math.max(1, Math.round(pts.length / (narrow ? 3 : 4)));
    const ticks = pts.map((p, i) => (i % step === 0 || i === pts.length - 1) ? `
      <text class="tick" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${String(p.t.getHours()).padStart(2, '0')}:00</text>` : '').join('');

    const peakIdx = pts.reduce((bi, p, i) => (p.v > pts[bi].v ? i : bi), 0);

    host.innerHTML = `
      <svg class="plot" viewBox="0 0 ${W} ${H}" role="img" tabindex="0"
           aria-label="${t().curve}，${state.lang === 'zh' ? '左右方向键逐小时查看' : 'use arrow keys to step through hours'}">
        ${winBand}
        ${bands}
        <path class="area" d="${area}"></path>
        <path class="series" d="${line}"></path>
        <line class="now-line" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"></line>
        <circle class="peak-dot" cx="${x(peakIdx).toFixed(1)}" cy="${y(pts[peakIdx].v).toFixed(1)}" r="3"></circle>
        <g class="cross" hidden>
          <line class="cross-line" y1="${T}" y2="${H - B}"></line>
          <circle class="cross-dot" r="4"></circle>
        </g>
        ${ticks}
      </svg>`;

    renderStats(pts, th);
    renderWindows(pts, th);
    wireChart(host.querySelector('svg'));
  }

  // 选中某一小时：曲线十字线 + 上方读数 + 滑块三者联动
  function paintSelection(i, { tip = false } = {}) {
    const pts = state.pts;
    const geom = state.geom;
    if (!pts.length || !geom) return;
    const idx = Math.max(0, Math.min(pts.length - 1, i));
    state.cursor = idx;
    const p = pts[idx];
    const { x, y, W, H } = geom;
    const px = x(idx), py = y(p.v);
    const lv = levelOf(p.v, thresholds()) ?? 0;
    const clock = fmtClock(p.t.toISOString());
    const date = dayLabel(p.t);
    const isNow = idx === 0;

    const svg = $('#curve svg');
    const cross = svg && svg.querySelector('.cross');
    if (cross) {
      cross.removeAttribute('hidden');
      cross.querySelector('.cross-line').setAttribute('x1', px);
      cross.querySelector('.cross-line').setAttribute('x2', px);
      cross.querySelector('.cross-dot').setAttribute('cx', px);
      cross.querySelector('.cross-dot').setAttribute('cy', py);
    }

    // 顶部读数：不靠气泡也能读到具体数值
    $('#ro-when').textContent = isNow ? t().nowLabelShort : `${date} ${clock}`;
    $('#ro-v').textContent = fmtPm(p.v);
    const lvEl = $('#ro-lv');
    lvEl.dataset.level = String(lv);
    lvEl.textContent = `L${lv} · ${LEVEL[state.lang][lv]}`;
    const delta = p.v - pts[0].v;
    const roDelta = $('#ro-delta');
    if (isNow) {
      roDelta.textContent = '';
    } else if (Math.abs(delta) < 0.5) {
      roDelta.textContent = t().deltaFlat;
    } else {
      roDelta.textContent = delta > 0 ? t().deltaUp(Math.abs(delta).toFixed(1)) : t().deltaDown(Math.abs(delta).toFixed(1));
      roDelta.dataset.dir = delta > 0 ? 'up' : 'down';
    }
    roDelta.dataset.show = isNow ? '0' : '1';

    const scrub = $('#scrub');
    const wrap = $('#scrub-wrap');
    if (scrub) {
      if (Number(scrub.value) !== idx) scrub.value = String(idx);
      scrub.setAttribute('aria-valuetext', t().tipAria(date, clock, fmtPm(p.v), lv));
    }
    if (wrap) {
      // 滑轨起止与绘图区对齐：padl/padr 来自 viewBox 的左右留白
      const padL = (x(0) / W) * 100;
      const padR = (x(pts.length - 1) / W) * 100;
      const ratio = idx / Math.max(1, pts.length - 1);
      wrap.style.setProperty('--padl', `${padL}%`);
      wrap.style.setProperty('--padr', `${padR}%`);
      wrap.style.setProperty('--fill', `${(padR - padL) * ratio}%`);
    }

    const tipEl = $('#curve-tip');
    if (tip) {
      tipEl.hidden = false;
      tipEl.dataset.level = String(lv);
      tipEl.innerHTML = `<span class="tip-time">${t().tipTitle(date, clock)}</span>
        <span class="tip-value">${fmtPm(p.v)}<i>µg/m³</i></span>
        <span class="tip-level">${t().tipLevel(lv)}</span>`;
      const ratio = px / W;
      tipEl.dataset.edge = ratio < 0.18 ? 'left' : ratio > 0.82 ? 'right' : 'mid';
      tipEl.style.left = `${(px / W) * 100}%`;
      tipEl.style.top = `${(py / H) * 100}%`;
    } else {
      tipEl.hidden = true;
    }
    $('#curve-live').textContent = t().tipAria(date, clock, fmtPm(p.v), lv);
  }

  function wireChart(svg) {
    if (!svg) return;
    const scrub = $('#scrub');
    const n = state.pts.length;
    scrub.max = String(n - 1);
    scrub.value = '0';

    const fromX = (clientX) => {
      const rect = svg.getBoundingClientRect();
      const { W, L, R } = state.geom;
      const vx = ((clientX - rect.left) / rect.width) * W;
      return Math.round(((vx - L) / (W - L - R)) * (n - 1));
    };
    const pin = (idx) => { state.pinned = true; state.pinnedIndex = idx; };

    svg.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch' && ev.buttons === 0) return;
      paintSelection(fromX(ev.clientX), { tip: true });
    });
    svg.addEventListener('pointerdown', (ev) => {
      const idx = fromX(ev.clientX);
      pin(idx);
      paintSelection(idx, { tip: true });
      if (svg.setPointerCapture) { try { svg.setPointerCapture(ev.pointerId); } catch (_) { /* 忽略 */ } }
    });
    svg.addEventListener('pointerleave', () => {
      paintSelection(state.pinned ? state.pinnedIndex : 0, { tip: false });
    });

    svg.addEventListener('keydown', (ev) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(ev.key)) return;
      ev.preventDefault();
      if (ev.key === 'Escape') { pin(0); return paintSelection(0, { tip: false }); }
      const next = ev.key === 'Home' ? 0
        : ev.key === 'End' ? n - 1
        : (state.cursor ?? 0) + (ev.key === 'ArrowRight' ? 1 : -1);
      pin(next);
      paintSelection(next, { tip: false });
    });

    // 用赋值而不是 addEventListener：renderCurve 会重跑，避免同一个滑块堆多层监听
    scrub.oninput = () => {
      const idx = Number(scrub.value);
      pin(idx);
      paintSelection(idx, { tip: false });
    };

    // 原生 range 的指针映射按整条宽度算，跟绘图区的左右留白对不上；
    // 所以指针交给容器自己算，原生 input 只保留键盘与读屏语义。
    const band = $('#scrub-band');
    const scrubIndex = (clientX) => {
      const rect = band.getBoundingClientRect();
      const { W, L, R } = state.geom;
      const padL = L / W, padR = (W - R) / W;
      const rel = (clientX - rect.left) / rect.width;
      const ratio = (rel - padL) / (padR - padL);
      return Math.round(Math.max(0, Math.min(1, ratio)) * (n - 1));
    };
    band.onpointerdown = (ev) => {
      const idx = scrubIndex(ev.clientX);
      pin(idx);
      paintSelection(idx, { tip: false });
      try { band.setPointerCapture(ev.pointerId); } catch (_) { /* 忽略 */ }
    };
    band.onpointermove = (ev) => {
      if (!ev.buttons) return;
      const idx = scrubIndex(ev.clientX);
      pin(idx);
      paintSelection(idx, { tip: false });
    };

    paintSelection(0, { tip: false });
  }

  // ---------------------------------------------------------------- persona
  function renderPersona() {
    const r = regionOf(state.area);
    if (!r) return;
    const th = thresholds();
    const p = PERSONAS.find((x) => x.id === state.persona) || PERSONAS[0];
    const lv = r.currentLevel != null ? r.currentLevel : levelOf(r.current, th);
    const nextLv = r.forecastLevel != null ? r.forecastLevel : levelOf(r.forecast, th);

    $('#persona-why').textContent = state.lang === 'zh' ? p.whyZh : p.whyEn;

    const shown = Math.min(3, (lv ?? 0) + p.offset);
    const row = adviceFor(shown)[p.kind] || adviceFor(lv)[p.kind] || '';
    $('#persona-advice').textContent = p.extra && state.lang === 'zh'
      ? `${row}${row ? ' ' : ''}${t().personaOutdoorExtra}`
      : p.extra ? `${row} ${t().personaOutdoorExtra}` : row;

    const horizon = seriesOf(r)[3];
    const clock = fmtClock((horizon ? horizon.t : new Date()).toISOString());
    const el = $('#persona-next');
    if (lv == null || nextLv == null) el.textContent = t().missing;
    else if (nextLv > lv) el.textContent = t().personaNextUp(clock, nextLv);
    else if (nextLv < lv) el.textContent = t().personaNextDown(clock, nextLv);
    else el.textContent = t().personaNextFlat(lv);
    el.dataset.dir = nextLv == null || lv == null ? 'flat' : nextLv > lv ? 'up' : nextLv < lv ? 'down' : 'flat';
  }

  // ----------------------------------------------------------------- ledger
  function renderLedger() {
    const r = regionOf(state.area);
    if (!r || !state.live) return;
    const km = haversine(r.lat, r.lon, r.dataLat ?? r.lat, r.dataLon ?? r.lon);
    const scale = state.live.nativeScaleKm || 45;
    const age = Math.max(0, Math.round((state.live.ageSeconds || 0) / 60));
    $('#ledger-dist').textContent = t().distValue(km.toFixed(1));
    $('#ledger-scale').textContent = `${scale} km`;
    $('#ledger-age').textContent = t().ageValue(age);
    $('#ledger-note').textContent = t().ledgerNote(
      areaName(state.area), km.toFixed(1), scale, fmtDateTime(state.live.referenceTime));
  }

  // ------------------------------------------------------------------ trust
  function renderTrust() {
    const metrics = state.boot && state.boot.interval && state.boot.interval.metrics;
    const node = metrics && metrics.test && metrics.test.by_node && metrics.test.by_node[state.area];
    const row = node || (metrics && metrics.test && metrics.test.overall);
    if (!row) {
      $('#trust-picp').textContent = t().missing;
      $('#trust-mpiw').textContent = t().missing;
      $('#trust-note').textContent = state.lang === 'zh'
        ? '这一版快照没有带区间指标，暂时无法给出覆盖率。'
        : 'This release carries no interval metrics, so coverage cannot be shown.';
      $('#trust-boundary').textContent = '';
      return;
    }
    const picp = Math.round(row.PICP * 1000) / 10;
    const mpiw = Math.round(row.MPIW * 10) / 10;
    const n = (row.n_samples || 0).toLocaleString('en-US');
    $('#trust-picp').textContent = `${picp}%`;
    $('#trust-picp-sub').textContent = t().picpSub(n);
    $('#trust-mpiw').textContent = mpiw.toFixed(1);
    $('#trust-note').textContent = t().trustNote(picp, mpiw.toFixed(1), n);
    $('#trust-boundary').textContent = t().trustBoundary;
  }

  // -------------------------------------------------------------------- load
  async function fetchJson(url) {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${url} → ${res.status}`);
    return res.json();
  }

  function showError(err) {
    $('#error').hidden = false;
    $('#main-card').hidden = true;
    $('#error-detail').textContent = `${t().errorHint}（${err && err.message ? err.message : 'unknown'}）`;
  }

  async function load({ silent = false } = {}) {
    if (!silent) $('#freshness').textContent = t().loading;
    try {
      const [live, boot] = await Promise.all([
        fetchJson('/api/live'),
        fetchJson('/api/bootstrap').catch(() => null),
      ]);
      if (!live || !Array.isArray(live.regions) || live.regions.length === 0) {
        throw new Error(`live status: ${live && live.status}`);
      }
      state.live = live;
      state.boot = boot;
      $('#error').hidden = true;
      $('#main-card').hidden = false;
      renderAll();
    } catch (err) {
      showError(err);
    }
  }

  // -------------------------------------------------------------------- wire
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.area = btn.dataset.area;
      applyStaticText();
      renderHero();
      renderCurve();
      renderPersona();
      renderLedger();
      renderTrust();
    });
  });

  document.querySelectorAll('.chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.persona = btn.dataset.persona;
      applyStaticText();
      renderPersona();
    });
  });

  $('#lang').addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('hz-lang', state.lang); } catch (_) { /* 隐私模式下忽略 */ }
    if (state.live) renderAll(); else applyStaticText();
  });

  $('#retry').addEventListener('click', () => load());

  try {
    const saved = localStorage.getItem('hz-lang');
    if (saved === 'en' || saved === 'zh') state.lang = saved;
  } catch (_) { /* 忽略 */ }

  applyStaticText();
  load();

  // 页面回到前台时刷新一次；平时 5 分钟一轮
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') load({ silent: true });
  });
  setInterval(() => load({ silent: true }), 5 * 60 * 1000);

  // 横竖屏切换 / 窗口跨过断点时重画曲线，避免 viewBox 与字号不匹配
  const mq = window.matchMedia('(max-width: 560px)');
  const onBreak = () => { if (state.live) renderCurve(); };
  if (mq.addEventListener) mq.addEventListener('change', onBreak);
  else if (mq.addListener) mq.addListener(onBreak);
})();
