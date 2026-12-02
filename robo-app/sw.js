// 画面ファイルだけキャッシュ（データは常に Firebase から）
const CACHE = "robo-v1";
const FILES = ["./", "index.html", "style.css", "app.js", "firebase-config.js", "manifest.json"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES))));
self.addEventListener("fetch", (e) => {
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
