// Ank's service worker. This is a template: the build (vite.config.ts) fills in the
// precache list and cache name, then writes it to dist/sw.js. It isn't bundled into the app.
//
// Strategy
// - install: cache the app shell (index.html, the hashed JS/CSS, fonts, icon, manifest)
// - page loads: network first, so a deploy shows up straight away; offline, the cached shell
// - other same-origin files: cache first. Bundled names are content-hashed, and the cache name
//   covers the contents of the public/ files, so a change to either installs a new worker
// - publisher sites are never touched: epapers always need a connection

const PRECACHE = __PRECACHE__
const CACHE = __CACHE__

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith('ank-shell-') && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.open(CACHE).then((cache) => cache.match('./', { ignoreSearch: true, ignoreVary: true })),
      ),
    )
    return
  }

  // ignoreVary: servers may send `Vary: Origin`, and module scripts carry an Origin header
  // the install-time request didn't. Each build's cache holds that build's files, so the copy is right.
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then(
      (hit) =>
        hit ??
        fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return res
        }),
    ),
  )
})
