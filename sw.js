/* CuentasCRM Service Worker — offline cache. 2026-09-24: solo borra SUS caches (GitHub Pages comparte origen con Caja, Admin, Costos, Pagos y Toppers). */
const CACHE = 'cuentascrm-v10';
const ASSETS = ['./', 'index.html', 'manifest.webmanifest', 'fecha-dmy.js?v=1', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(ASSETS.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k.startsWith('cuentascrm') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const sameOrigin = url.origin === self.location.origin;
  const matchCache = () => caches.match(e.request).then(hit => hit || (sameOrigin ? caches.match(e.request, { ignoreSearch: true }) : null));
  if (sameOrigin) {
    // Network-first para archivos propios: actualiza al instante online y nunca queda pegado offline
    e.respondWith(
      fetch(new Request(e.request, { cache: 'no-cache' })).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
          return res;
        }
        return matchCache().then(hit => hit || (e.request.mode === 'navigate' ? caches.match('index.html') : null) || res);
      }).catch(() => matchCache().then(hit => hit || (e.request.mode === 'navigate' ? caches.match('index.html') : null) || new Response('', { status: 503 })))
    );
    return;
  }
  // Recursos externos (PDF.js / Tesseract CDN): cache-first, pero solo cachear respuestas OK
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
      }
      return res;
    }).catch(() => new Response('', { status: 503 })))
  );
});
