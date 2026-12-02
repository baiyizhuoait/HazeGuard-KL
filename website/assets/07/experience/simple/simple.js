/* 一屏看懂：现在多少、三小时后多少、该怎么做。只读 /api/live 与 /api/bootstrap，不改数据。 */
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
    },
  };

  const $ = (sel) => document.querySelector(sel);
  const state = { live: null, boot: null, area: 'KL_City', lang: 'zh' };

  const t = () => TEXT[state.lang];
  const areaName = (id) => (AREAS.find((a) => a.id === id) || AREAS[0])[state.lang];

  function levelOf(pm, thresholds) {
    if (pm == null || !Number.isFinite(pm)) return null;
    let level = 0;
    for (const cut of thresholds) if (pm >= cut) level += 1;
    return level;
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

  function fmtDateTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return t().missing;
    if (state.lang === 'zh') {
      return `${d.getMonth() + 1}月${d.getDate()}日 ${fmtClock(iso)}`;
    }
    const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return `${d.getDate()} ${month}, ${fmtClock(iso)}`;
  }

  function minutesSince(iso) {
    const then = new Date(iso).getTime();
    if (Number.isNaN(then)) return null;
    return Math.max(0, Math.round((Date.now() - then) / 60000));
  }

  function regionOf(id) {
    return (state.live && state.live.regions || []).find((r) => r.id === id) || null;
  }

  // ------------------------------------------------------------------ render
  function renderAll() {
    applyStaticText();
    renderFreshness();
    renderHero();
    renderCurve();
    renderCompare();
  }

  function applyStaticText() {
    document.documentElement.lang = state.lang === 'zh' ? 'zh-Hans' : 'en';
    document.title = t().title;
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
    document.querySelector('#compare-heading').textContent = t().compare;
    $('#next-when').textContent = t().next;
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

  function renderHero() {
    const r = regionOf(state.area);
    const thresholds = (state.boot && state.boot.thresholds) || [15, 35, 55];
    if (!r) return;

    const now = r.current;
    const lv = r.currentLevel != null ? r.currentLevel : levelOf(now, thresholds);
    $('#pm-now').textContent = fmtPm(now);

    const pill = $('#level-pill');
    pill.dataset.level = String(lv ?? 0);
    pill.textContent = lv == null ? t().missing : `L${lv} · ${LEVEL[state.lang][lv]}`;

    // 标记在 0–55+ 的色带上；超出 55 就贴右端
    const marker = $('#scale-marker');
    const span = 55 + 25; // 0–15, 15–35, 35–55, 55–80
    const capped = Math.max(0, Math.min(now == null ? 0 : now, 80));
    marker.style.left = `calc(${(capped / span) * 100}% - 1.5px)`;

    const advice = adviceFor(lv);
    $('#advice').textContent = advice.general || t().missing;
    $('#advice-sensitive').textContent = advice.sensitive || t().missing;

    const nextLevel = r.forecastLevel != null ? r.forecastLevel : levelOf(r.forecast, thresholds);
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
    const thresholds = (state.boot && state.boot.thresholds) || [15, 35, 55];
    list.innerHTML = '';
    AREAS.forEach((area) => {
      const r = regionOf(area.id);
      if (!r) return;
      const lv = r.currentLevel != null ? r.currentLevel : levelOf(r.current, thresholds);
      const nextLv = r.forecastLevel != null ? r.forecastLevel : levelOf(r.forecast, thresholds);
      const li = document.createElement('li');
      li.innerHTML = `
        <span class="dot" style="background:var(--l${lv ?? 0})"></span>
        <span class="name">${areaName(area.id)}</span>
        <span class="now">${fmtPm(r.current)}</span>
        <span class="then">${t().then(fmtPm(r.forecast), nextLv ?? 0)}</span>`;
      list.appendChild(li);
    });
  }

  // ------------------------------------------------------------------- curve
  function renderCurve() {
    const host = $('#curve');
    const r = regionOf(state.area);
    const thresholds = (state.boot && state.boot.thresholds) || [15, 35, 55];
    if (!r || !Array.isArray(r.hours) || r.hours.length === 0) {
      host.innerHTML = `<p class="muted">${t().missing}</p>`;
      return;
    }

    const W = 640, H = 170, L = 30, R = 10, T = 12, B = 22;
    const pts = r.hours.map((h) => ({ t: new Date(h.time), v: h.pm }))
      .filter((p) => Number.isFinite(p.v));
    if (pts.length < 2) {
      host.innerHTML = `<p class="muted">${t().missing}</p>`;
      return;
    }

    const maxV = Math.max(60, Math.ceil(Math.max(...pts.map((p) => p.v)) / 10) * 10);
    const x = (i) => L + (i * (W - L - R)) / (pts.length - 1);
    const y = (v) => T + (1 - v / maxV) * (H - T - B);

    const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const area = `${line} L${x(pts.length - 1).toFixed(1)},${H - B} L${x(0).toFixed(1)},${H - B} Z`;

    const bands = thresholds.filter((v) => v < maxV).map((v) => `
      <line class="band-line" x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"></line>
      <text class="band-text" x="${L - 4}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`).join('');

    const step = Math.max(1, Math.round(pts.length / 4));
    const ticks = pts.map((p, i) => (i % step === 0 || i === pts.length - 1) ? `
      <text class="tick" x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle">${String(p.t.getHours()).padStart(2, '0')}:00</text>` : '').join('');

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${t().curve}">
        ${bands}
        <path class="area" d="${area}"></path>
        <path class="series" d="${line}"></path>
        <line class="now-line" x1="${L}" x2="${L}" y1="${T}" y2="${H - B}"></line>
        ${ticks}
      </svg>`;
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
})();
