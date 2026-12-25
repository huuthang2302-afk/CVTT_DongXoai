const CACHE_NAME = 'cvtt-dong-xoai-pwa-v32';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/app.css',
  './css/pdf-docs.css',
  './css/theme.css',
  './assets/masterplan-bg.jpg',
  './assets/author-avatar.png',
  './data/published-data.json',
  './data/published-data.js',
  './data/gdrive-pdfs.js',
  './maps/cvtt-dong-xoai-parcels.geojson',
  './maps/cvtt-dong-xoai-parcels.js',
  './maps/cvtt-dong-xoai-boundaries.js',
  './maps/cvtt-dong-xoai-qh.js',
  './js/core.js',
  './js/dashboard.js',
  './js/parcels.js',
  './js/households.js',
  './js/transfer.js',
  './js/zalo-smart-import.js',
  './js/drawer.js',
  './js/excel-gsheet.js',
  './js/map.js',
  './js/init-pwa.js',
  './js/pro-features.js',
  './js/pdf-docs.js',
  './js/vendor/pdf.min.js',
  './js/vendor/pdf.worker.min.js',
  './icon-192.png',
  './icon-512.png',
  './maskable-192.png',
  './maskable-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Chỉ cache tài nguyên cùng nguồn (GitHub Pages), không chặn request Google Sheets / Gemini / CDN
  if (url.origin !== self.location.origin) return;

  const isHtmlOrData =
    req.mode === 'navigate' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.json') ||
    url.pathname.endsWith('.geojson');

  if (isHtmlOrData) {
    // Network-First cho HTML & JSON để luôn ưu tiên bản mới nhất, mất mạng dùng cache
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Stale-While-Revalidate cho CSS, JS, hình ảnh tĩnh: phản hồi tức thì từ cache và cập nhật ngầm
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
