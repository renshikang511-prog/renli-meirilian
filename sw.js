const CACHE_PREFIX = "hr-daily-static-";
const CACHE = CACHE_PREFIX + "2026-12-09.1";
const PICTURE_CACHE = "hr-daily-personal-paper-images";
const files = [
  "./", "./index.html", "./styles.css", "./app.js", "./practice.js", "./storage.js",
  "./library.js", "./exam-dates.js", "./recent-papers.js",
  "./manifest.webmanifest", "./bank.json", "./study-banks.json", "./LICENSE-Alune.txt",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./images/love-note.jpg",
].map((file) => new URL(file, self.registration.scope).href);
const appPages = [files[0], files[1]];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(
    files.map((file) => new Request(file, { cache: "reload" })),
  )));
  self.skipWaiting();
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
  if (event.request.destination === "image" && requestUrl.origin === "https://file.233.com") {
    event.respondWith(caches.open(PICTURE_CACHE).then(async (cache) => await cache.match(target) || fetch(event.request)));
    return;
  }
  if (!files.includes(target)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(
      event.request.mode === "navigate" && appPages.includes(target) ? files[0] : target,
    );
    return cached || fetch(event.request);
  })());
});
