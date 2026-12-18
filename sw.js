"use strict";
importScripts("./settings.js");

// Increment for every release. The previous worker keeps open shows on their
// own revision until the last window using it closes.
const VERSION = "1";
const scope = self.registration.scope;
const prefix = "birthday:" + scope + ":";
const shell = prefix + "shell-" + VERSION;
const media = prefix + "media-" + VERSION;
const absolute = path => new URL(path, scope).href;
const files = [
  "index.html", "style.css", "settings.js", "manifest.webmanifest",
  "js/app.js", "js/time.js", "js/offline.js", "js/effects.js",
  "assets/gift.svg", "assets/lake.webp", "assets/portrait.webp",
  "assets/icon-180.png", "assets/icon-192.png", "assets/icon-512.png",
  "assets/fonts/PlayfairDisplay_400Regular.ttf",
  "assets/fonts/PlayfairDisplay_400Regular_Italic.ttf",
  "assets/fonts/DMSans_400Regular.ttf", "assets/fonts/DMSans_700Bold.ttf",
].map(absolute);
const extras = [...new Set([
  ...BIRTHDAY.photos.map(photo => photo.preview || photo.src), BIRTHDAY.music, BIRTHDAY.video,
].filter(Boolean).map(absolute).filter(url => url.startsWith(scope)))];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(shell).then(cache =>
    cache.addAll(files.map(url => new Request(url, { cache:"reload" })))));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== shell && k !== media)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// The cached response is the complete file. Seeking needs a partial response,
// including for mobile browsers probing just the first two bytes.
async function rangeResponse(response, header) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return response;
  const blob = await response.blob();
  const size = blob.size;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (start >= size || end < start) {
    return new Response(null, {status:416, headers:{"Content-Range":"bytes */" + size}});
  }
  return new Response(blob.slice(start, end + 1), {status:206, headers:{
    "Content-Type":blob.type, "Accept-Ranges":"bytes",
    "Content-Length":String(end - start + 1), "Content-Range":"bytes " + start + "-" + end + "/" + size,
  }});
}
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  let key = request.url.split("?")[0];
  if (key === scope) key = absolute("index.html");
  const store = files.includes(key) ? shell : extras.includes(key) ? media : null;
  if (!store) return;
  event.respondWith((async () => {
    const hit = await caches.match(key, { cacheName:store });
    if (!hit) return fetch(request);
    const range = request.headers.get("Range");
    return range ? rangeResponse(hit, range) : hit;
  })());
});

let busy = false;
self.addEventListener("message", event => {
  const port = event.ports[0];
  if (!port || !["status","save","remove"].includes(event.data)) return;
  if (busy) return port.postMessage({ error:"Another window is updating downloads. Try again shortly." });
  busy = true;
  event.waitUntil((async () => {
    try {
      if (event.data === "remove") await caches.delete(media);
      const cache = await caches.open(media);
      let count = 0;
      for (const url of extras) {
        if (await cache.match(url)) count++;
        else if (event.data === "save") {
          port.postMessage({progress:count, total:extras.length});
          const response = await fetch(url, {cache:"no-store"});
          if (response.status !== 200 || response.headers.get("content-type")?.includes("text/html")) {
            throw new Error("Invalid media response");
          }
          await cache.put(url, response);
          count++;
        }
      }
      port.postMessage({count, total:extras.length});
    } catch {
      port.postMessage({error:"Download incomplete. Check storage, connection and filenames, then retry."});
    } finally {
      busy = false;
    }
  })());
});
