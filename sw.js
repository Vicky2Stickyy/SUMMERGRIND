// RELEASES: bump this name on every publish. Changing sw.js is what makes phones download
// the new version and show the "Update" banner.
const CACHE = "arc365-v21";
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
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];
// Only the app's own files and Google Fonts are ever cached. API traffic
// (Supabase auth + data) always goes straight to the network so tokens and
// personal data never end up in Cache Storage.
const CACHEABLE_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  // cache: "reload" skips the browser's HTTP cache so a new version never installs stale files.
  // No skipWaiting() here: the page shows "Update available" and the user decides when to switch.
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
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
  if (!sameOrigin && !CACHEABLE_HOSTS.includes(url.hostname)) return; // API traffic: never touched
  if (sameOrigin && url.searchParams.has("code")) return;            // OAuth return: straight to network

  if (sameOrigin) {
    // App files: serve the exact copy installed with this version (index.html, app.js etc.
    // always match each other). New versions arrive by installing a new service worker.
    event.respondWith(
      caches.match(req, { ignoreSearch: req.mode === "navigate" })
        .then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : null))
        .then((hit) => hit || fetch(req))
    );
    return;
  }

  // Google Fonts: cached copy first, refreshed in the background.
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(req).then((hit) => {
      const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }))
  );
});
