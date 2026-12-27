// Keeps the app itself on the phone, so the diary opens without a network. Raise VERSION with every change.
const VERSION = 'v1', CACHE = 'daily-label-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/ui.js', 'js/log.js', 'js/progress.js', 'js/more.js', 'js/store.js', 'js/nutri.js', 'js/db.js', 'js/foods.js', 'js/scan.js', 'js/exercises.js', 'data/basics.json', 'lib/zxing.js', 'lib/zxing_reader.wasm', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('daily-label-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
