/* في نت: آخر نسخة. ما في نت أو بطيء: النسخة المحفوظة. ملف جديد؟ ضيفه لـ FILES وغيّر رقم CACHE. */
const CACHE = 'teta-v4';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/core.js', 'js/store.js', 'js/app.js', 'fonts/ar.woff2', 'fonts/la.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('teta-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request, e.request.mode === 'navigate' ? undefined : { cache: 'no-cache' });
    if (!hit) return net;
    try { const r = await Promise.race([net, new Promise((_, no) => setTimeout(no, 3500))]); if (!r || !r.ok) throw 0; return r; } catch (x) { net.catch(() => {}); return hit; }
  })());
});
