/*
 * Aerospace Launcher service worker: keeps the launcher itself available offline.
 * Pages, scripts and data are served fresh when online and from the last copy when not.
 * Builds are not cached here: "Stow offline" puts them in their own cache (js/core.js),
 * which the launch page reads directly.
 */
const SHELL = "aerospace-shell-v1";
self.addEventListener("install", (e) => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: url.pathname.endsWith("play.html") }).then((r) => r || Response.error())),
  );
});
