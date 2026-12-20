/* Level Up service worker. Bump CACHE_VERSION whenever any app file changes. */
const CACHE_VERSION = 'v4';
const CACHE = 'levelup-' + CACHE_VERSION;
const ASSETS = ['./', './index.html', './styles-v4.css', './core-v4.js', './app-v4.js', './manifest.json',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('levelup-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// Fresh HTML when online; cached versioned app assets when offline.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (req.mode === 'navigate') {
      try {
        const net=await fetch(req);
        if(net.ok){await cache.put(req,net.clone());return net;}
      } catch (_) {}
      return (await cache.match(req)) || (await cache.match('./index.html')) || Response.error();
    }
    const hit=await cache.match(req);
    if(hit)return hit;
    try {
      const net=await fetch(req);
      if(net.ok)await cache.put(req,net.clone());
      return net;
    } catch (_) { return Response.error(); }
  }));
});
