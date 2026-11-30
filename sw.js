// RELEASES: bump this name on every publish. Changing sw.js is what makes phones download
// the new version and show the "Update" banner.
const CACHE = "arc365-v25";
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
  "./icons/favicon-32.png",
  "./icons/badge-96.png"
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

/* ============ REMINDERS (Web Push) ============
   The `notify` Edge Function sends an encrypted JSON payload:
   { title, body, tag, url, actions: [{ action, title }], questId } */
const ACTION_ROUTES = {
  "open-quests": () => "?n=quests",
  "open-sleep": () => "?n=sleep",
  "open-progress": () => "?n=progress",
  "start-timer": (d) => d.questId ? `?n=start&q=${encodeURIComponent(d.questId)}` : "?n=quests",
  "complete": (d) => d.questId ? `?n=complete&q=${encodeURIComponent(d.questId)}` : "?n=quests",
};
const SAFE_QUEST_ID = /^[A-Za-z0-9_-]{1,64}$/;

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = { title: "Arc 365", body: event.data ? event.data.text() : "" }; }
  const questId = typeof d.questId === "string" && SAFE_QUEST_ID.test(d.questId) ? d.questId : null;
  const actions = (Array.isArray(d.actions) ? d.actions : [])
    .filter((a) => a && ACTION_ROUTES[a.action]).slice(0, 2)
    .map((a) => ({ action: a.action, title: String(a.title || "").slice(0, 30) }));
  const url = typeof d.url === "string" && d.url.startsWith("./?n=") ? d.url : "./?n=quests";
  event.waitUntil(self.registration.showNotification(String(d.title || "Arc 365").slice(0, 80), {
    body: String(d.body || "").slice(0, 200),
    icon: "./icons/icon-192.png",
    badge: "./icons/badge-96.png",
    tag: typeof d.tag === "string" ? d.tag.slice(0, 40) : undefined,
    renotify: false,
    actions,
    data: { url, questId },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const route = event.action && ACTION_ROUTES[event.action] ? "./" + ACTION_ROUTES[event.action](d) : (d.url || "./?n=quests");
  const target = new URL(route, self.registration.scope).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const open = wins.find((w) => w.url.startsWith(self.registration.scope));
    if (open) {
      await open.focus();
      open.postMessage({ type: "arc-notification", route: new URL(target).search });
    } else {
      await self.clients.openWindow(target);
    }
  })());
});

// The browser rotated this device's push address: ask the page to re-register when next opened.
self.addEventListener("pushsubscriptionchange", () => {});
