// Tignes Explorer offline shell. Must sit next to index.html so its scope
// covers the home-screen start URL.
const CACHE = 'tignes-explorer-v22';
const CORE = ['./', 'index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.allSettled(CORE.map((url) =>
      cache.add(new Request(new URL(url, self.registration.scope), { cache: 'reload' }))
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !isFont) return; // live data: network only

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: request.mode === 'navigate' });
    const network = fetch(request).then((response) => {
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone());
      }
      return response;
    }).catch(() => null);
    if (cached && request.mode !== 'navigate') {
      event.waitUntil(network);
      return cached;
    }
    const fresh = await network;
    if (!fresh && cached) return cached;
    if (fresh) return fresh;
    if (request.mode === 'navigate') {
      const shell = await cache.match(new URL('index.html', self.registration.scope));
      if (shell) return shell;
    }
    return Response.error();
  })());
});
