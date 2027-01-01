// This worker only serves the published app files in its own directory.
importScripts("./sw-manifest.js");
const base = self.registration.scope;
const prefix = "stromschlag-comic-studio:" + base + ":";
const cacheName = prefix + buildId;
const files = new Map(
  Object.entries(releaseFiles).map(([name, hash]) => [
    new URL(name, base).href,
    hash,
  ]),
);

function download(url, hash) {
  // A cached or partially published file must never mix two versions.
  return fetch(url + "?file=" + encodeURIComponent(hash), {
    cache: "reload",
    integrity: "sha256-" + hash,
    redirect: "error",
  }).then((response) => {
    if (!response.ok) throw Error("Download fehlgeschlagen");
    return response;
  });
}

// The browser activates this version only after the last old tab closes.
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const entries = await Promise.all(
        Array.from(files, async ([url, hash]) => [
          url,
          await download(url, hash),
        ]),
      );
      const cache = await caches.open(cacheName);
      await Promise.all(
        entries.map(([url, response]) => cache.put(url, response)),
      );
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === base ? base + "index.html" : url.href;
  const hash = files.get(key);
  if (!hash) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const cached = await cache.match(key);
      if (cached) return cached;
      const response = await download(key, hash);
      event.waitUntil(cache.put(key, response.clone()));
      return response;
    })(),
  );
});
