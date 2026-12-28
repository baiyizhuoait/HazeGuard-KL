/* HazeGuard-KL · 主屏应用的服务工作者
 *
 *   1. 把页面外壳缓存下来，断网时仍能从主屏图标打开；
 *   2. 把看过的地图瓦片/边界缓存下来，现场断网时地图不至于全白。
 *   3. 独立保存冻结的测试集和验证集回放包，供本机服务停止后使用。
 *
 * 明确不快取 /api/：实时空气与模型统计必须走网络，失败时由页面
 * 自己回落到内置快照（geo-and-fallback.js），这里不做第二次猜测。
 */
const CACHE = 'hg-shell-v6';
const REPLAY_PACKS = ['/replay/test.json.gz', '/replay/val.json.gz'];
const SHELL = [
  '/',
  '/styles.css?v=replay-6',
  '/app.js?v=replay-6',
  '/geo-and-fallback.js',
  '/vendor/leaflet.css',
  '/vendor/leaflet.js',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled([...SHELL, ...REPLAY_PACKS].map((url) =>
        cache.add(new Request(url, { cache: 'reload' })))))
      .catch(() => null)   // 单个资源缺失不应让安装整体失败
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hg-shell-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;   // 外部瓦片/接口交给浏览器
  if (url.pathname.startsWith('/api/')) return;      // 数据一律实时取

  // 打开页面：先网络，失败再用缓存的外壳
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/').then((hit) => hit || Response.error()))
    );
    return;
  }

  // 其余静态资源：先给缓存，同时后台更新
  event.respondWith(
    caches.match(request, { cacheName: CACHE }).then((hit) => {
      if (hit && REPLAY_PACKS.includes(url.pathname)) return hit;
      const refreshed = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => hit);
      return hit || refreshed;
    })
  );
});
