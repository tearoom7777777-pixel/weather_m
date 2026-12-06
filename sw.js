// 서비스 워커: 앱 화면 파일은 저장해 두고(오프라인에서도 열림),
// 날씨 데이터는 항상 인터넷에서 최신으로 받아옵니다.
// 파일을 수정해 다시 올릴 때는 아래 버전 숫자를 올려 주세요. (예: v2)
const CACHE = "weather_m-v9";
const SHELL = [
  "./",
  "index.html",
  "css/style.css",
  "js/config.js",
  "js/mountains.js",
  "js/util.js",
  "js/api.js",
  "js/map.js",
  "js/course.js",
  "js/app.js",
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return; // 날씨 API는 캐시하지 않음
  // 네트워크 우선, 실패하면 저장본 사용
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html")))
  );
});
