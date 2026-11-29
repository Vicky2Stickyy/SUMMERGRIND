const CACHE = "summer-grind-v14";
const ASSETS = [
  "./",
  "./index.html",
  "./app.js",
  "./config.js",
  "./vendor/supabase-js-2.119.0.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];
// Only the app's own files and Google Fonts are ever cached. API traffic
// (Supabase auth + data) always goes straight to the network so tokens and
// personal data never end up in Cache Storage.
const CACHEABLE_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !CACHEABLE_HOSTS.includes(url.hostname)) return; // let the browser handle it
  if (sameOrigin && url.searchParams.has("code")) return;            // OAuth redirect — never cache

  event.respondWith(
    caches.match(req, { ignoreSearch: sameOrigin && req.mode === "navigate" }).then((cached) => {
      const network = fetch(req)
        .then((response) => {
          if (response && response.ok && (response.type === "basic" || response.type === "cors")) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
