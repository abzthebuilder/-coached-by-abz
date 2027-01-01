// Coached by ABZ service worker: shows phone notifications and opens the right page when one is tapped,
// and shows a branded "You're offline" page when a page can't load (no signal in the gym).
// It never caches the app's pages, so the app always shows the latest version: the only thing kept on
// the phone is that one offline page.
const OFFLINE_CACHE = "abz-offline-v2";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .catch(() => {}) // never block installing (and notifications) on this
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith("abz-offline-") && n !== OFFLINE_CACHE).map((n) => caches.delete(n)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
      await self.clients.claim();
    })(),
  );
});

// Only full page loads are touched, and only when the network fails. Everything else (data, images,
// saving) goes straight to the network as if this file didn't exist.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.mode !== "navigate" || req.method !== "GET") return;
  event.respondWith(
    (async () => {
      try {
        const preloaded = await event.preloadResponse;
        if (preloaded) return preloaded;
        return await fetch(req);
      } catch (e) {
        const offline = await caches.match(OFFLINE_URL);
        if (offline) return offline;
        throw e;
      }
    })(),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Coached by ABZ", {
      body: data.body || "",
      icon: "/icon/192",
      badge: "/icon/192",
      tag: data.tag,
      renotify: Boolean(data.tag),
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if (w.url.startsWith(self.location.origin) && "focus" in w) {
          try {
            await w.navigate(url);
          } catch {
            /* not controlled yet: just focus */
          }
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
