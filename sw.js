const CACHE = 'chess-analyser-offline-v4';
const CORE = [
  './',
  './index.html',
  './openings.js',
  './manifest.json',
  './icon.png',
  './stockfish-19-lite-single.js',
  './stockfish-19-lite-single.wasm',
  'https://cdn.jsdelivr.net/npm/chess.js@1.0.0/+esm'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE).then(c => Promise.allSettled(CORE.map(u => c.add(u))))
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => {
  const {type, urls} = e.data || {};
  if (type === 'CACHE_URLS' && Array.isArray(urls)) {
    e.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      let ok = 0;
      for (const u of urls) {
        try { await cache.add(u); ok++; } catch {}
      }
      e.source?.postMessage({type: 'CACHE_DONE', ok, total: urls.length});
    })());
  }
  if (type === 'CLEAR_CACHE') {
    e.waitUntil(
      caches.delete(CACHE).then(() => e.source?.postMessage({type: 'CACHE_CLEARED'}))
    );
  }
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;
  if (/googleapis\.com|accounts\.google\.com|explorer\.lichess\.ovh|lichess\.org\/api|api\.chess\.com/.test(url)) {
    return;
  }
  // Для HTML-сторінки (index.html) — спочатку мережа, щоб оновлення з GitHub Pages з'являлись одразу, а офлайн брався кеш
  const isHtml = e.request.mode === 'navigate' || /\/($|(index\.html|openings\.js)(\?.*)?$)/.test(url);
  if (isHtml) {
    e.respondWith(
      fetch(e.request, {cache: 'no-cache'}).then(res => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      }).catch(() => caches.match(e.request).then(c => c || caches.match('./index.html')))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then(cached => {
      const net = fetch(e.request).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
