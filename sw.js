const CACHE_PREFIX = "hr-daily-static-";
const CACHE = CACHE_PREFIX + "2026-12-08.1";
const files = [
  "./", "./index.html", "./styles.css", "./app.js", "./practice.js", "./storage.js",
  "./manifest.webmanifest", "./bank.json", "./LICENSE-Alune.txt",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
].map((file) => new URL(file, self.registration.scope).href);
const appPages = [files[0], files[1]];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(
    files.map((file) => new Request(file, { cache: "reload" })),
  )));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);
  requestUrl.search = "";
  requestUrl.hash = "";
  const target = requestUrl.href;
  if (!files.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(
      event.request.mode === "navigate" && appPages.includes(target) ? files[0] : target,
    );
    return cached || fetch(event.request);
  })());
});
