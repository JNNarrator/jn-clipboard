/*
 * Offline shell for the web build.
 *
 * Asset file names are content-hashed, so a precache list would have to be
 * generated at build time. Runtime caching avoids that: every same-origin GET is
 * served from cache when offline and refreshed in the background otherwise, and
 * navigations fall back to the cached shell so a cold start still boots.
 */
const CACHE = "jn-clipboard-shell-v2";
// Relative on purpose: the worker lives beside index.html, so this list works
// whether the app is served from the origin root or from a sub-path such as
// /clipboard/. The scope is derived from where the worker was registered.
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];
const SHELL_PAGE = "./index.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navigations: network first, cached shell when offline.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(SHELL_PAGE, copy));
          return response;
        })
        .catch(() => caches.match(SHELL_PAGE).then((cached) => cached ?? Response.error())),
    );
    return;
  }

  // API 请求一律不碰缓存。
  //
  // 同步协议是有状态的：pull 带上 since 游标，服务端回 nextSeq。一旦把
  // 某次 pull 的响应缓存下来，客户端会永远拿到同一个结果——游标再也不前进，
  // 表现为"网页端只推不拉、手机发来的内容永远不出现"。
  // 真实的坑：11:06 那次 pull 返回空（当时确实没新数据），这条空响应被
  // 永久缓存，此后所有 pull 都命中它，last_seq 卡在 441 就再没动过，
  // 连 nginx 都看不到请求——排查时极易误判成"客户端没发起同步"。
  //
  // 另外 state 也是 GET，被缓存后连探测都不再发请求。
  if (url.pathname.includes("/api/")) return;

  // Everything else: cache first, then network (and remember it).
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (!response.ok || response.type === "opaque") return response;
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
        return response;
      });
    }),
  );
});
