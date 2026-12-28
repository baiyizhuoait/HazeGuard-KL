const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright-core');

const base = process.env.HG_BASE_URL || 'http://127.0.0.1:8765';
const screenshots = process.env.HG_SCREENSHOT_DIR;
const reference = '2026-12-08T10:00:00+08:00';
const regionNames = ['KL_City', 'Port_Klang', 'Sepang', 'Hulu_Langat'];

function region(id, values) {
  return {
    id,
    lat: 3.1,
    lon: 101.7,
    current: 93,
    forecast: 94,
    hours: values.map(([hour, pm]) => ({ time: `2026-12-08T${hour}:00+08:00`, pm })),
  };
}

async function browserTest(t, { serviceWorkers = 'allow' } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.HG_BROWSER_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1120 }, reducedMotion: 'reduce', timezoneId: 'UTC', serviceWorkers });
  page.on('pageerror', (error) => assert.fail(error));
  return page;
}

async function expectText(page, selector, text) {
  await page.waitForFunction(([selector, text]) =>
    document.querySelector(selector)?.textContent.includes(text), [selector, text], { timeout: 15000 });
}

async function screenshot(page, name) {
  if (!screenshots) return;
  await fs.mkdir(screenshots, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(screenshots, name) });
}

async function openDashboard(page) {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('#btn-skip-veil').click();
  await page.locator('#loading-veil').waitFor({ state: 'hidden' });
}

async function liveFixture(page, regions) {
  await page.route('**/api/live*', (route) => {
    if (new URL(route.request().url()).pathname === '/api/live_wind') return route.fulfill({ json: { vectors: [] } });
    return route.fulfill({ json: { status: 'fresh', referenceTime: reference, regions } });
  });
}

async function checkAreaMap(page, selected, fallback = false) {
  assert.equal(await page.locator('#live-svg-fallback').isVisible(), fallback);
  const map = page.locator(fallback ? '#live-svg-fallback' : '#live-leaflet-map');
  assert.equal(await map.locator('.hg-map-node.selected').getAttribute('data-map-area'), selected);
  const frame = await map.boundingBox();
  const pins = await map.locator('.hg-map-node').evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().toJSON()));
  assert.equal(pins.length, 4);
  for (const [i, pin] of pins.entries()) {
    assert.ok(pin.left >= frame.x && pin.right <= frame.x + frame.width &&
      pin.top >= frame.y && pin.bottom <= frame.y + frame.height, `${selected}: pin ${i} was clipped`);
    for (const other of pins.slice(i + 1)) {
      assert.ok(pin.right <= other.left || pin.left >= other.right ||
        pin.bottom <= other.top || pin.top >= other.bottom, `${selected}: labels overlap`);
    }
  }
  return pins.map((pin) => pin.left - frame.x);
}

test('city selections retain a regional view with four readable labels on desktop and mobile', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, regionNames.map((id) => region(id, [['10:00', 123.4], ['13:00', 38.5]])));
  await openDashboard(page);
  await page.locator('#btn-lang').click();
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 930 });
    for (const id of regionNames) {
      await page.locator(`.region-card[data-area="${id}"]`).click();
      const x = await checkAreaMap(page, id);
      if (id === 'KL_City') {
        await page.locator('[data-map-jump="Port_Klang"]').click();
        const shifted = await checkAreaMap(page, 'Port_Klang');
        assert.ok(shifted[0] >= x[0] && shifted[0] - x[0] < 80);
        if (width === 1440) assert.ok(shifted[0] > x[0] + 10);
        assert.ok(Math.abs((shifted[1] - shifted[0]) - (x[1] - x[0])) <= 2);
      }
    }
    await page.locator('.hg-map-node[data-map-area="Sepang"]').click();
    await checkAreaMap(page, 'Sepang');
    await page.locator('#btn-map-zin').click();
    await page.locator('#btn-map-fit').click();
    await checkAreaMap(page, 'Sepang');
  }
});

test('failed detail tiles use local overview tiles without disabling the map', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, regionNames.map((id) => region(id, [['10:00', 23.5]])));
  await page.route('**/tiles/10/**', (route) => route.fulfill({ status: 404, body: '' }));
  await openDashboard(page);
  await page.waitForFunction(() => document.querySelectorAll('.leaflet-tile[style*="/tiles/9/"]').length >= 4, null, { timeout: 8000 });
  await page.locator('.region-card[data-area="Port_Klang"]').click();
  await checkAreaMap(page, 'Port_Klang');
  await page.locator('[data-map-time="plus3"]').click();
  await checkAreaMap(page, 'Port_Klang');
});

test('the offline outline map keeps the same four clickable labels when Leaflet is unavailable', async (t) => {
  const page = await browserTest(t);
  await page.route('**/vendor/leaflet.js', (route) => route.abort('failed'));
  await liveFixture(page, regionNames.map((id) => region(id, [['10:00', 23.5]])));
  await openDashboard(page);
  await page.locator('#btn-lang').click();
  await checkAreaMap(page, 'KL_City', true);
  await page.locator('[data-fb-area="Port_Klang"]').click();
  await checkAreaMap(page, 'Port_Klang', true);
  await page.setViewportSize({ width: 360, height: 840 });
  await page.locator('#live-svg-fallback.compact-pins').waitFor();
  await page.locator('[data-fb-area="Hulu_Langat"]').click();
  await checkAreaMap(page, 'Hulu_Langat', true);
});

test('missing location clears advice and windows while an actual zero remains L0', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, [
    region('KL_City', [['10:00', 22], ['11:00', 21], ['12:00', 20], ['13:00', 19]]),
    region('Port_Klang', [['10:00', null], ['11:00', null]]),
    region('Sepang', [['10:00', 0]]),
  ]);
  await openDashboard(page);
  await expectText(page, '#hero-pm', '22.0');
  assert.equal(await page.locator('#win-best-t').isVisible(), true);

  await page.locator('.region-card[data-area="Port_Klang"]').click();
  await expectText(page, '#hero-pm', '暂无数据');
  await expectText(page, '#hero-advice', '该地点在所选时段暂无 CAMS 读数');
  await expectText(page, '#rc-badge-Port_Klang', '暂无数据');
  await expectText(page, '.hg-map-node.selected[data-level="missing"] .hg-map-val', '暂无数据');
  assert.equal(await page.locator('body').getAttribute('data-risk'), 'missing');
  assert.equal(await page.locator('#gauge-pin').isVisible(), false);
  assert.equal(await page.locator('#hero-level-pill').isVisible(), false);
  assert.equal(await page.locator('#persona-advice').textContent(), '');
  assert.equal(await page.locator('#horizon-delta').textContent(), '');
  assert.equal(await page.locator('#win-best-t').textContent(), '');
  await screenshot(page, 'home-missing-reading.png');

  await page.locator('#btn-lang').click();
  await expectText(page, '#hero-advice', 'No CAMS reading for this location at the selected time');
  await expectText(page, '.hg-map-node.selected .hg-map-val', 'No data');
  await page.locator('#btn-lang').click();
  await expectText(page, '#hero-advice', '该地点在所选时段暂无 CAMS 读数');

  await page.locator('.region-card[data-area="Sepang"]').click();
  await expectText(page, '#hero-pm', '0.0');
  await expectText(page, '#hero-level-pill', 'L0');
  await expectText(page, '#horizon-pm', '暂无预报');
  assert.equal(await page.locator('#gauge-pin').isVisible(), true);
  assert.equal(await page.locator('#persona-next').textContent(), '');
});

for (const direct of [false, true]) {
  test(`exact departure and +3h timestamps via ${direct ? 'direct Open-Meteo' : 'local live API'}`, async (t) => {
    const page = await browserTest(t);
    const regions = [
      region('KL_City', [['19:00', 39], ['11:00', 11], ['10:00', 12], ['17:00', 17]]),
      region('Port_Klang', [['10:00', 19], ['16:00', 24], ['19:00', 49]]),
      region('Sepang', [['10:00', 4], ['11:00', 5]]),
    ];
    if (direct) {
      await page.clock.setFixedTime(new Date(reference));
      await page.route('**/api/live', (route) => route.fulfill({ status: 503, body: '' }));
      await page.route('**/api/live_wind', (route) => route.fulfill({ json: { vectors: [] } }));
      await page.route('https://air-quality-api.open-meteo.com/**', (route) => route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        json: regionNames.map((id) => {
          const hours = regions.find((r) => r.id === id)?.hours || [];
          return { latitude: 3.1, longitude: 101.7, hourly: {
            time: hours.map((h) => h.time.slice(0, 16)), pm2_5: hours.map((h) => h.pm),
          } };
        }),
      }));
    } else {
      await liveFixture(page, regions);
    }

    await openDashboard(page);
    await expectText(page, '#hero-pm', '12.0');
    await page.locator('#btn-toggle-compare').click();
    await expectText(page, '#compare-copy', '7.0 µg/m³');
    await page.locator('#live-departure').selectOption('6');
    await expectText(page, '#hero-pm', '暂无预报');
    await expectText(page, '#horizon-label', '19:00');
    await expectText(page, '#horizon-pm', '39.0');
    await expectText(page, '#rc-next-KL_City', '+3h 39.0');
    await expectText(page, '#rc-next-Sepang', '暂无预报');
    await expectText(page, '#map-time-readout', '16:00 · 暂无预报');
    await expectText(page, '.hg-map-node.selected .hg-map-val', '暂无预报');
    await expectText(page, '#compare-copy', '在同一时刻均有预报');
    assert.equal(await page.locator('#horizon-delta').textContent(), '');
    assert.equal(await page.locator('#win-best-t').textContent(), '');

    await page.locator('[data-map-time="plus3"]').click();
    await expectText(page, '#map-time-readout', '19:00');
    await expectText(page, '.hg-map-node.selected .hg-map-val', '39.0');
    await page.locator('#live-scrubber').evaluate((scrubber) => {
      scrubber.value = '2';
      scrubber.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expectText(page, '#map-time-readout', '17:00');
    await expectText(page, '.hg-map-node.selected .hg-map-val', '17.0');
    await page.locator('#btn-lang').click();
    await expectText(page, '#hero-pm', 'No forecast');
    await expectText(page, '#compare-copy', 'forecast for the same time');
  });
}

test('a cached dashboard can replay August with all cities, rules and 26 nodes after going offline', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, [region('KL_City', [['10:00', 22]])]);
  await openDashboard(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
  await page.context().setOffline(true);
  await page.goto(base + '/?lang=en&theme=dark&view=replay', { waitUntil: 'domcontentloaded' });
  await page.locator('#btn-skip-veil').click();
  await expectText(page, '#rp-status', 'Full test set');
  await expectText(page, '#rp-date-range', '2026-03-14 – 2026-10-31');
  const date = page.locator('#rp-date');
  assert.equal(await date.inputValue(), '2026-08-12');
  await expectText(page, '#rp-hour-select option:checked', '12:00');
  await expectText(page, '#rp-now-pm', '26.7');
  await expectText(page, '#rp-pred-pm', '32.7');
  await expectText(page, '#rp-pred-lv', 'L1');
  await expectText(page, '#rp-valid-lbl', '15:00');
  await page.locator('#rp-map-host svg').waitFor();
  assert.equal(await page.locator('#rp-map-host .map-node').count(), 26);
  await page.locator('#rp-rule').selectOption('M7');
  await expectText(page, '#rp-pred-lv', 'L2');
  await expectText(page, '#rp-pred-pm', '32.7');
  await page.locator('#rp-reveal-btn').click();
  await expectText(page, '#rp-outcome-text', '43.8 µg/m³ (L2)');
  await screenshot(page, 'offline-august-replay.png');
  await date.fill('2026-08-31');
  for (const id of ['Port_Klang', 'Sepang', 'KL_City']) {
    await page.locator('#rp-city').selectOption(id);
    await page.locator('#rp-map-host [data-node="' + id + '"] circle[r="12"]').waitFor();
    assert.equal(await date.inputValue(), '2026-08-31');
    await expectText(page, '#rp-hour-select option:checked', '12:00');
    assert.equal(await page.locator('#rp-hour-select option').count(), 24);
  }
  await page.locator('#rp-split').selectOption('val');
  await expectText(page, '#rp-status', 'Full validation set');
  await expectText(page, '#rp-date-range', '2025-07-25 – 2026-03-13');
  await date.fill('2025-08-01');
  await expectText(page, '#rp-issue-lbl', '08-01');
  await page.locator('#rp-split').selectOption('test');
  await expectText(page, '#rp-status', 'Full test set');
  assert.equal(await date.inputValue(), '2026-08-31');
});

test('missing archives only show the labelled sample until a full replay retry succeeds', async (t) => {
  const page = await browserTest(t, { serviceWorkers: 'block' });
  await liveFixture(page, [region('KL_City', [['10:00', 22]])]);
  await page.route('**/replay/*.json.gz', (route) => route.abort('failed'));
  await page.route('**/api/series?*', (route) => route.abort('failed'));
  await page.route('**/api/snapshot?*', (route) => route.abort('failed'));
  await openDashboard(page);
  await page.locator('#nav-replay').click();
  await expectText(page, '#rp-scenarios-title', '离线测试集样本');
  await expectText(page, '#rp-status', '离线测试集样本 · 吉隆坡 · 2026-03-15 05:00 – 2026-03-19 04:00 MYT');
  await page.locator('#rp-chart-host svg').waitFor();
  await page.locator('#rp-date').fill('2026-03-15');
  await page.locator('#rp-hour-select').selectOption('0');
  await page.locator('#rp-map-host svg').waitFor();
  await expectText(page, '#rp-now-pm', '20.1');
  await page.locator('#rp-date').fill('2026-03-19');
  await expectText(page, '#rp-map-host', '该时刻无地图快照');
  assert.equal(await page.locator('#rp-map-host svg').count(), 0);

  await page.locator('#rp-split').selectOption('val');
  await expectText(page, '#rp-status', '离线状态下无验证集回放');
  assert.equal(await page.locator('#rp-scenarios').isVisible(), false);
  await expectText(page, '#rp-map-host', '该时刻无地图快照');
  assert.equal(await page.locator('#rp-chart-host svg, #rp-map-host svg, .moment-btn').count(), 0);
  assert.equal(await page.locator('#rp-now-pm').textContent(), '—');
  assert.equal(await page.locator('#rp-pred-pm').textContent(), '—');
  assert.equal(await page.locator('#rp-hour-select').isDisabled(), true);
  await screenshot(page, 'offline-validation-replay.png');

  await page.locator('#btn-lang').click();
  await expectText(page, '#rp-status', 'No validation-set replay available offline');
  await expectText(page, '#rp-map-host', 'No map snapshot for this time');
  await page.locator('#rp-split').selectOption('test');
  await expectText(page, '#rp-status', 'Offline test-set sample');
  await expectText(page, '#rp-scenarios-title', 'Offline test sample');
  await page.locator('#rp-chart-host svg').waitFor();
  await page.locator('#rp-date').fill('2026-03-15');
  await page.locator('#rp-hour-select').selectOption('0');
  await page.locator('#rp-map-host svg').waitFor();
  await expectText(page, '#rp-now-pm', '20.1');
  await page.unroute('**/api/series?*');
  await page.unroute('**/api/snapshot?*');
  await page.locator('#rp-retry').click();
  await expectText(page, '#rp-pred-pm', '32.7');
  assert.equal(await page.locator('#rp-date').inputValue(), '2026-08-12');
  assert.equal(await page.locator('#rp-status').isVisible(), false);
});

test('local replay API serves distinct splits and the mixed benchmark displays frozen scores', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, [region('KL_City', [['10:00', 22]])]);
  await openDashboard(page);
  const testResponse = page.waitForResponse('**/api/series?node=KL_City&split=test');
  await page.locator('#nav-replay').click();
  const testSeries = await (await testResponse).json();
  await page.locator('#rp-chart-host svg').waitFor();
  assert.equal(await page.locator('#rp-status').isVisible(), false);
  const testDate = await page.locator('#rp-date').inputValue();
  assert.equal(testDate, '2026-08-12');
  assert.equal(await page.locator('#rp-date').getAttribute('min'), '2026-03-14');
  assert.equal(await page.locator('#rp-date').getAttribute('max'), '2026-10-31');
  await expectText(page, '#rp-hour-select option:checked', '12:00');
  await expectText(page, '#rp-scenarios-title', '完整测试集');
  await page.locator('#btn-lang').click();
  await expectText(page, '#rp-scenarios-title', 'full test set');
  await expectText(page, '#rp-scenarios .card-sub', 'independent of the selected date');
  await page.locator('#rp-map-host svg').waitFor();
  const positions = await Promise.all(['.replay-chart-card', '.replay-map-card', '#rp-reveal-btn', '#rp-scenarios', '.benchmark-card']
    .map((selector) => page.locator(selector).boundingBox()));
  const [chart, map, reveal, scenarios, benchmark] = positions;
  assert.ok(Math.max(chart.y + chart.height, map.y + map.height) <= reveal.y);
  assert.ok(reveal.y + reveal.height <= scenarios.y && scenarios.y + scenarios.height <= benchmark.y);
  const cards = page.locator('#rp-scenarios .moment-btn');
  assert.equal(await cards.count(), 4);
  const moment = await cards.first().locator('.moment-t').textContent();
  await cards.first().click();
  assert.equal(await page.locator('#rp-date').inputValue(), moment.slice(0, 10));
  assert.equal(await page.locator('#rp-hour-select option:checked').textContent(), moment.slice(11, 16));
  await page.locator('#btn-lang').click();

  const valResponse = page.waitForResponse('**/api/series?node=KL_City&split=val');
  await page.locator('#rp-split').selectOption('val');
  const valSeries = await (await valResponse).json();
  await expectText(page, '#rp-scenarios-title', '完整验证集');
  await page.locator('#rp-chart-host svg').waitFor();
  assert.equal(await page.locator('#rp-status').isVisible(), false);
  assert.notEqual(await page.locator('#rp-date').inputValue(), testDate);
  assert.notEqual(valSeries.rows[0][0], testSeries.rows[0][0]);

  const details = await (await page.request.get(`${base}/api/details`)).json();
  const scores = details.tables['all_models_benchmark.csv'];
  const columns = ['Macro_F1', 'Balanced_Accuracy', 'High_Risk_Recall', 'MAOE', 'Severe_Jumping_Error_Rate', 'Avg_Asymmetric_Cost'];
  const expected = scores.map((r) =>
    [r.model.replaceAll('_', ' '), ...columns.map((c) => Number(r[c]).toFixed(4)), `${r.result_version} · ${r.feature_set}`]);
  const displayed = await page.locator('#bench-tbody tr').evaluateAll((rows) =>
    rows.map((r) => [...r.cells].map((c) => c.textContent)));
  assert.deepEqual(displayed, expected);
  assert.equal(await page.locator('#bench-table .best-cell').count(), 0);
  await expectText(page, '#bench-version-note', 'M8 为历史对照');
  await page.locator('#btn-lang').click();
  await expectText(page, '#bench-version-note', 'M8 is a historical baseline');
});

test('bootstrap honours the fixed-width interval version instead of the built-in snapshot', async (t) => {
  const page = await browserTest(t);
  await liveFixture(page, [
    region('KL_City', [['10:00', 22], ['11:00', 21]]),
  ]);
  // 后端选固定宽度区间时，本区与总体都必须取 calibrated 记录（75.3 / 83.3 / 16,647）。
  const boot = await (await page.request.get(`${base}/api/bootstrap`)).json();
  boot.interval = {
    ...boot.interval,
    version: 'fixed',
    metrics: {
      ...boot.interval.metrics,
      test: {
        by_node: {
          KL_City: { calibrated: { PICP: 0.7527482429266534, MPIW: 27.38674540845643, n_samples: 5549 } },
        },
        calibrated: { PICP: 0.8329428725896558, MPIW: 27.207686745897306, n_samples: 16647 },
      },
    },
  };
  await page.route('**/api/bootstrap*', (route) => route.fulfill({ json: boot }));

  await openDashboard(page);

  await expectText(page, '#trust-model-v', '75.3%');
  await expectText(page, '#trust-model-p', '83.3%');
  await expectText(page, '#trust-model-p', '16,647');
  const overall = await page.locator('#trust-model-p').textContent();
  assert.ok(!overall.includes('88.1%'), `fixed 版本不应出现自适应区间的 88.1%：${overall}`);
  await screenshot(page, 'trust-strip-fixed-interval.png');
});

test('offline snapshot keeps the local bootstrap statistics and reports the snapshot time', async (t) => {
  const page = await browserTest(t);
  await page.route('**/api/live', (route) => route.fulfill({ status: 503, body: '' }));
  await page.route('**/api/live_wind*', (route) => route.fulfill({ json: { vectors: [] } }));
  await page.route('https://air-quality-api.open-meteo.com/**', (route) => route.abort('failed'));
  // 用一组只可能来自后端的数字，验证实时空气断线后 bootstrap 仍然生效。
  const boot = await (await page.request.get(`${base}/api/bootstrap`)).json();
  boot.interval = {
    ...boot.interval,
    version: 'adaptive',
    metrics: {
      ...boot.interval.metrics,
      test: {
        by_node: { KL_City: { PICP: 0.1234, MPIW: 20.5, n_samples: 111 } },
        overall: { PICP: 0.4321, MPIW: 21.5, n_samples: 2222 },
      },
    },
  };
  await page.route('**/api/bootstrap*', (route) => route.fulfill({ json: boot }));

  await openDashboard(page);

  await expectText(page, '#status-text', '快照');
  const status = (await page.locator('#status-text').textContent()).trim();
  const when = status.split('·').slice(1).join('·').trim();
  assert.ok(when, `页顶应给出快照时刻：${status}`);

  await expectText(page, '#trust-grid-p', '内置快照');
  await expectText(page, '#trust-grid-p', when);
  await expectText(page, '#trust-model-v', '12.3%');
  await expectText(page, '#trust-model-p', '43.2%');
  await expectText(page, '#trust-model-p', '2,222');
  await screenshot(page, 'trust-strip-offline-snapshot.png');
});
