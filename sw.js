
const VERSION = 'bohraday-shell-v1';
const ASSET_CACHE = `${VERSION}-assets`;
const SHELL_CACHE = `${VERSION}-shell`;
const API_CACHE = 'bohraday-public-calendar-v1';
const BASE = new URL('./', self.registration.scope);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    const response = await fetch(BASE.href, { cache: 'reload' });
    if (!response.ok) throw new Error('Unable to cache BohraDay app shell');
    await shell.put(BASE.href, response.clone());
    const html = await response.text();
    const assetUrls = [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css))["']/g)]
      .map(match => new URL(match[1], BASE).href)
      .filter(url => new URL(url).origin === self.location.origin);
    const assets = await caches.open(ASSET_CACHE);
    await Promise.all(assetUrls.map(async url => {
      try {
        const asset = await fetch(url);
        if (asset.ok) await assets.put(url, asset);
      } catch { /* A missing optional asset must not block installation. */ }
    }));
    await Promise.all(['favicon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'].map(async path => {
      const url = new URL(path, BASE).href;
      try { const icon = await fetch(url); if (icon.ok) await shell.put(url, icon); } catch {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name =>
      (name.startsWith('bohraday-shell-') || name.startsWith('bohraday-shell-v') || name.startsWith('bohraday-shell-v1-assets')) &&
      name !== SHELL_CACHE && name !== ASSET_CACHE
    ).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(BASE.href)) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) {
          const shell = await caches.open(SHELL_CACHE);
          await shell.put(BASE.href, fresh.clone());
        }
        return fresh;
      } catch {
        const shell = await caches.open(SHELL_CACHE);
        return (await shell.match(BASE.href)) || Response.error();
      }
    })());
    return;
  }

  if (['script', 'style', 'image', 'font'].includes(request.destination)) {
    event.respondWith((async () => {
      const assets = await caches.open(ASSET_CACHE);
      const cached = await assets.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) await assets.put(request, response.clone());
        return response;
      } catch {
        return Response.error();
      }
    })());
  }
});
