const VERSION = "coro-loop-v6";
const SHELL = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== "shared-files").map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);

  // Audios compartidos desde otra app (menÃº "Compartir" de Android)
  if (req.method === "POST" && url.pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      const fd = await req.formData();
      const files = fd.getAll("audios");
      const cache = await caches.open("shared-files");
      for (const k of await cache.keys()) await cache.delete(k);
      let i = 0;
      for (const f of files) {
        await cache.put(new Request(new URL("shared/" + (i++) + "/" + encodeURIComponent(f.name), self.registration.scope).href),
          new Response(f, { headers: { "content-type": f.type || "audio/ogg" } }));
      }
      return Response.redirect(new URL("./?shared=" + files.length, self.registration.scope).href, 303);
    })());
    return;
  }

  if (req.method !== "GET") return;
  // Red primero (para recibir actualizaciones), cachÃ© si no hay conexiÃ³n
  e.respondWith(fetch(req).then(r => {
    const copy = r.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return r;
  }).catch(() => caches.match(req).then(r => r || caches.match("index.html"))));
});
