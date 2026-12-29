// Network first, so a new version shows as soon as there is a connection. The saved copy is for offline.
const CACHE = 'macrochat-v6-__VERSION__';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((x) => x.put(r, c)); } return res; };
  // Fonts never change under the same name.
  if (u.pathname.includes('/fonts/')) { e.respondWith(caches.match(r).then((m) => m || fetch(r).then(keep))); return; }
  // 'no-cache' asks the server every time. Without it the browser may hand back its own copy for ten minutes.
  e.respondWith(fetch(r.url, { cache: 'no-cache' }).then(keep).catch(() => caches.match(r).then((m) => m || caches.match('./index.html'))));
});
