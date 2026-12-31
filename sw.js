/* Keeps a full copy of the app on the device so it opens without internet.
   Change VERSION whenever you upload changed files. */
const VERSION = 'rota-6';
const FILES = ['./', 'index.html', 'css/app.css', 'css/themes.css', 'css/food.css', 'css/kitchen.css', 'css/nature.css', 'css/train.css', 'css/more.css', 'css/guide.css', 'data/moves.js', 'data/library.js', 'data/recipes.js', 'data/foods.js', 'lib/zxing-reader.js', 'lib/zxing_reader.wasm', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-180.png',
  ...['calc', 'store', 'i18n', 'sv', 'ui', 'nature', 'nutrients', 'foods', 'log', 'eat', 'scan', 'moves', 'figure', 'train', 'player', 'train-page', 'today', 'kitchen', 'food-page', 'targets', 'insight', 'body', 'recovery', 'progress', 'extras', 'learn', 'you', 'guide', 'onboarding', 'main'].map(f => `js/${f}.js`),
  ...['familjen-grotesk-latin', 'familjen-grotesk-latin-ext', 'figtree-latin', 'figtree-latin-ext'].map(f => `fonts/${f}-wght-normal.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rota-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => e.data === 'go' && self.skipWaiting());
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
