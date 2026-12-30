/*
 * Munchor Food Hall service worker.
 *
 * The app is one HTML file plus a barcode library and two fonts, so an
 * installed copy can open with no signal: the shell is NETWORK FIRST (a
 * fresh deploy always wins when online) and falls back to the last copy.
 * Nothing from the Munchor backend or Stripe is ever cached: menus, orders,
 * sign-in and payments always go to the network (they are other origins,
 * and this worker only answers for its own files and the font hosts).
 */
const VERSION = "foodhall-v72-rrtrucks1223";
const SHELL = `shell-${VERSION}`;
const LIBS = `libs-${VERSION}`;
const PRECACHE = ["/", "/app.css?v=h4f8e81ac", "/core.js?v=h9ebde915", "/claim.js?v=h899eebbd", "/r3.css?v=hc2d9ba4d", "/r3.js?v=h8f895b07", "/r3-sheet.js?v=hddf07217", "/r3-vessel-data.js?v=hf9bdaa63", "/r3-vessel.js?v=hb830ccd0", "/r3-menu.js?v=h589bbc55", "/hood-video.js?v=hf34748c9", "/r3-menu.css?v=h13ab7e06", "/r3-front.js?v=h974cf63c", "/r3-truck.js?v=h6fcc3914", "/r3-front.css?v=h4934e438", "/r3-flags.js?v=h66084f39", "/unclaimed-stores.js?v=h7eebf20e", "/retail-stores.js?v=hc9401556", "/views.js?v=h799964fc", "/r3-looks.js?v=hdda7aafe", "/r3-looks.css?v=h40c827a2", "/live.js?v=hee0e9115", "/bridge.js?v=h6d41aa3c", "/live-order.js?v=h50372523", "/deals.js?v=hf45447ff", "/help.js?v=hcf1e42c8", "/messages.js?v=hdc27f170", "/track.js?v=h6a0bb816", "/track.css?v=h998b6903", "/near-areas.js?v=hc4cc190e", "/near.js?v=hf2586c81", "/drops.js?v=h70d15540", "/drops-hood.js?v=ha0cc3924", "/catering.js?v=h73023468", "/vendor/supabase-2.110.1.js", "/foodhall.css?v=h4c82a39d", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png", "/img/munchor-wordmark.webp"];
const LIB_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com", "www.webplug.co"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE)).catch(() => null).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== SHELL && n !== LIBS).map((n) => caches.delete(n)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  /* Pinned library, fonts and the Web Plug install kit: network first so
     updates land, cached copy when there is no signal. */
  if (LIB_HOSTS.includes(url.hostname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(LIBS).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || Response.error()))
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  /* a claim link carries a private token in its path: never keep a copy of it in the cache */
  if (req.mode === "navigate" && url.pathname.startsWith("/claim/")) {
    event.respondWith(fetch(req).catch(async () => (await caches.match("/")) || Response.error()));
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          /* Each page is kept under its own path, so /compare/ never replaces the app shell. */
          if (fresh.ok) (await caches.open(SHELL)).put(url.pathname, fresh.clone());
          return fresh;
        } catch {
          return (await caches.match(url.pathname)) || (await caches.match("/")) || new Response(
            `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>No signal · Food Hall</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#070512;color:#F6F3FF;font:16px/1.5 system-ui;text-align:center;padding:24px"><main><h1 style="font-size:20px;margin:0 0 8px">No signal here</h1><p style="color:#978FC6;margin:0 auto;max-width:32ch">The Food Hall hasn't been opened on this phone with a connection yet. It will load as soon as you're back online.</p></main>`,
            { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }
          );
        }
      })()
    );
    return;
  }

  /* Product photos: cache as they're seen, so a shelf you've browsed shows offline. */
  if (url.pathname.startsWith("/img/")) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(LIBS).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  /* Scripts, styles, data files and the manifest are NETWORK FIRST too (hub #1228: an old copy was answered from the cache for 20 minutes after a deploy).
     Their URLs also carry a content hash (tools/stamp.mjs), so a changed file is a new URL; the cache is only the offline fallback.
     Only same-origin GETs of static file types are kept: never /api/, never a claim link, never anything with a query other than ?v=. */
  const staticFile = /\.(?:js|css|json|webmanifest|png|ico|svg)$/.test(url.pathname) && !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/claim/") && /^(?:\?v=[\w-]+)?$/.test(url.search);
  if (staticFile) {
    event.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req).then((hit) => hit || Response.error()))
    );
    return;
  }
  event.respondWith(fetch(req).catch(() => caches.match(req).then((hit) => hit || Response.error())));
});
