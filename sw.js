const CACHE = 'sledopyt-v7';
const TILES = 'sledopyt-tiles-v6';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon.svg',
  './data/index.json', './data/poi/izmailovo.json',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

let puts = 0;
function trim() {
  if (++puts % 30 !== 0) return;
  caches.open(TILES).then(async c => {
    const keys = await c.keys();
    if (keys.length > 500) for (let i = 0; i < keys.length - 400; i++) await c.delete(keys[i]);
  });
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const h = new URL(req.url).hostname;
  const stash = h.includes('arcgisonline.com') || h.includes('tile.openstreetmap.org') ||
                h.includes('overpass') || h.includes('api.openstreetmap.org') || h.includes('maps.mail.ru');

  if (stash) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res && (res.ok || res.type === 'opaque')) { c.put(req, res.clone()); trim(); }
        return res;
      } catch (err) { return hit || Response.error(); }
    }));
    return;
  }

  /* Данные точек: сначала сеть (чтобы новые точки появлялись сразу), офлайн — последняя копия из кэша */
  const u = new URL(req.url);
  if (u.origin === location.origin && u.pathname.includes('/data/')) {
    e.respondWith(fetch(req).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return r;
    }).catch(() => caches.match(req).then(hit => hit || Response.error())));
    return;
  }

  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => {
      const copy = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return r;
    }).catch(() => caches.match('./index.html')));
    return;
  }

  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return r;
  }).catch(() => hit)));
});
