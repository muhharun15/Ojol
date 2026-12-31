const CACHE = 'ojol-rush-preview-v225';
// Only this app's own versioned caches are ours to delete: Cache Storage is
// shared per origin, so root must not wipe the preview cache (or caches of
// other projects on the same GitHub Pages origin), and vice versa.
const OWN_CACHE = /^ojol-rush-preview-v\d+$/;
// Canonical assets only. './' is deliberately absent: it is the same 3 MB
// document as './index.html', and precaching both stored it twice.
const ASSETS = ['./index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './assets/bike8-data.js'];
const SCOPE_PATH = new URL(self.registration.scope).pathname;
// Map a request URL to its canonical cache key, or null for anything that is
// not one of our assets (query variants like ?utm_source=... must not each
// store another copy of the document).
function canonicalKey(url) {
  if (url.pathname === SCOPE_PATH || url.pathname === SCOPE_PATH + 'index.html') return './index.html';
  if (url.pathname === SCOPE_PATH + 'manifest.webmanifest') return './manifest.webmanifest';
  if (url.pathname === SCOPE_PATH + 'icon.svg') return './icon.svg';
  if (url.pathname === SCOPE_PATH + 'icon-192.png') return './icon-192.png';
  if (url.pathname === SCOPE_PATH + 'icon-512.png') return './icon-512.png';
  if (url.pathname === SCOPE_PATH + 'icon-maskable-512.png') return './icon-maskable-512.png';
  if (url.pathname === SCOPE_PATH + 'apple-touch-icon.png') return './apple-touch-icon.png';
  if (url.pathname === SCOPE_PATH + 'assets/bike8-data.js') return './assets/bike8-data.js';
  return null;
}
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c =>
      // cache:'reload' bypasses the HTTP cache (GitHub Pages max-age=600),
      // so a new cache never precaches the previous release's document.
      // index.html is mandatory; the rest are best-effort so a transient
      // icon/manifest failure cannot kill offline support entirely.
      c.add(new Request('./index.html', { cache: 'reload' }))
        .then(() => Promise.allSettled(ASSETS.slice(1).map(a => c.add(new Request(a, { cache: 'reload' })))))
        .then(rs => Promise.allSettled(rs.flatMap((r, i) => r.status === 'rejected' ? [c.add(new Request(ASSETS[i + 1], { cache: 'reload' }))] : []))) // v208 B4 retry sekali non-index
    ).then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => OWN_CACHE.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  let url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  const key = canonicalKey(url);
  // F3: only canonical assets are intercepted. An unknown path under this
  // scope (e.g. preview/ before its own worker is active, where this root
  // worker is the one in control) is left to the browser entirely: online
  // it gets the real response (including a real 404), offline it fails as
  // itself -- never this scope's index.html served under the wrong URL.
  if (!key) return;
  // Network-first with revalidation: players always get the newest
  // release online instead of an HTTP-cached copy up to 10 minutes old.
  const network = fetch(new URL(key, self.registration.scope).href, { cache: 'no-cache' }).then(res => {
      if (res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        // waitUntil: a floating put can be dropped when the worker is
        // terminated right after the response is delivered.
        e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}));
        return res;
      }
      if (res && !res.ok) {
        // F2: fetch resolves on HTTP errors, so a transient deploy-time
        // 404/5xx used to be served even with a healthy cache. Prefer the
        // cache; with an empty cache serve the original error response
        // (never mask it, and never let it overwrite the cache).
        return caches.open(CACHE).then(c => c.match(key)).then(hit => hit || res).catch(() => res);
      }
      return res;
    }).catch(() =>
      caches.open(CACHE).then(c => c.match(key)).then(hit => hit || Response.error())
    );
  // F1: a hanging network (bad signal, not offline) must not block
  // navigation forever while a healthy cache exists. Race fetch vs
  // ~5s for every canonical asset (v208 B3): timer wins + cache hit -> serve cache,
  // fetch keeps running via waitUntil (no abort) so its put still
  // updates the cache for the next visit; empty cache -> wait fetch.
  e.waitUntil(network.catch(() => {}));
  const timer = new Promise(resolve => setTimeout(() => resolve(null), 5000));
  e.respondWith(Promise.race([network, timer.then(() =>
    caches.open(CACHE).then(c => c.match(key)).then(hit => hit || network).catch(() => network)
  )]));
});
