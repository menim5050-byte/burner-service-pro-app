// Service worker: lets the installed app open without signal. Only this site's own files are cached.
// Server data (Supabase) is never touched here: the app keeps its own offline copy per user.
// - Page (index.html): network first, so a new version arrives as soon as there is signal.
// - Built files (assets/, hashed names): cache first.
// - Book pictures, icons, manuals: cached when first used, refreshed in the background.
const CACHE = 'bsp-shell-v1';

/** Keep a page for opening without signal only after its own files are kept: half a new version would open blank. */
async function keepPage(res) {
  const c = await caches.open(CACHE);
  const html = await res.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
  for (const f of new Set(files)) if (!(await c.match(f))) await c.add(f);
  await c.put('./', res);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const res = await fetch('./', { cache: 'no-store' });
    if (!res.ok) return;
    await keepPage(res);
    await c.addAll(['./manifest.webmanifest', './icons/icon-192.png']);
  })().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // The demo video (opened directly, played with range requests): straight to the network.
  if (/\.mp4$|\/demo\.html$/i.test(url.pathname)) return;
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        // Always ask the server for the page: the browser may otherwise reuse its own copy for 10 minutes (GitHub Pages).
        // A browser that refuses the option gets the plain request.
        const res = await fetch(req, { cache: 'no-cache' }).catch(() => fetch(req));
        // Only the app page itself is kept as the offline page (a manual PDF opened in a tab must not replace it).
        if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) e.waitUntil(keepPage(res.clone()).catch(() => {}));
        return res;
      } catch {
        return (await caches.match(req)) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }
  if (url.pathname.includes('/assets/')) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    })());
    return;
  }
  if (/\/(hmi-images|lamtec-images|icons|manuals)\//.test(url.pathname) || url.pathname.endsWith('.webmanifest')) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; });
      if (hit) { net.catch(() => {}); return hit; }
      return net;
    })());
  }
});
