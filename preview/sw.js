const CACHE = 'ojol-rush-preview-v183';
// Only this app's own versioned caches are ours to delete: Cache Storage is
// shared per origin, so root must not wipe the preview cache (or caches of
// other projects on the same GitHub Pages origin), and vice versa.
const OWN_CACHE = /^ojol-rush-preview-v\d+$/;
// Canonical assets only. './' is deliberately absent: it is the same 3 MB
// document as './index.html', and precaching both stored it twice.
const ASSETS = ['./index.html', './manifest.webmanifest', './icon.svg'];
const SCOPE_PATH = new URL(self.registration.scope).pathname;
// Map a request URL to its canonical cache key, or null for anything that is
// not one of our assets (query variants like ?utm_source=... must not each
// store another copy of the document).
function canonicalKey(url) {
  if (url.pathname === SCOPE_PATH || url.pathname === SCOPE_PATH + 'index.html') return './index.html';
  if (url.pathname === SCOPE_PATH + 'manifest.webmanifest') return './manifest.webmanifest';
  if (url.pathname === SCOPE_PATH + 'icon.svg') return './icon.svg';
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
  if (!key && e.request.mode !== 'navigate') return;
  e.respondWith(
    // Network-first with revalidation: players always get the newest
    // release online instead of an HTTP-cached copy up to 10 minutes old.
    fetch(key ? new URL(key, self.registration.scope).href : e.request.url, { cache: 'no-cache' }).then(res => {
      if (key && res && res.ok && res.type === 'basic') {
        const copy = res.clone();
        // waitUntil: a floating put can be dropped when the worker is
        // terminated right after the response is delivered.
        e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {}));
      }
      return res;
    }).catch(() =>
      caches.open(CACHE).then(c => c.match(key || './index.html')).then(hit => hit || Response.error())
    )
  );
});

// Deploy trigger 2026-12-18: preview v168 (Pages deploy retry, no gameplay change).
