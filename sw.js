// Offline use: the app's own files come from the cache; everything else goes to the network untouched.
// VERSION is written by scripts/build.mjs from the files' contents, so a changed app is a new cache.
const VERSION = '3708a5c4dc02';
const FILES = ['./', 'index.html', 'app.css', 'manifest.webmanifest', 'fonts/Jost.woff2', 'js/app.js', 'js/art.js', 'js/chart.js', 'js/config.js', 'js/link.js', 'js/model.js', 'js/money.js', 'js/seed.js', 'js/sources.js', 'js/store.js', 'js/vault.js', 'js/viewport.js', 'icons/icon.svg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/launch-1179x2556.png'];
const CACHE = `bal-${VERSION}`;
const OWN = new Set(FILES.map((file) => new URL(file, self.registration.scope).href));

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('bal-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  url.search = url.hash = '';
  if (event.request.method !== 'GET' || !OWN.has(url.href)) return;
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(url.href)).then((hit) => hit ?? fetch(event.request)));
});
