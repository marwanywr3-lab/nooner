/* يخزّن التطبيق على الجهاز: الزيارة الثانية وما بعدها لا تحتاج شبكة.
   عند تغيير أي ملف من الواجهة، ارفع رقم CACHE ليحمّل الجميع النسخة الجديدة. */
const CACHE = 'nooner-v18';
const FILES = [
  './',
  'index.html',
  'styles.css?v=5',
  'config.js',
  'js/i18n.js?v=3',
  'js/icons.js?v=3',
  'js/core.js?v=3',
  'js/blocks.js?v=3',
  'js/board.js?v=1',
  'js/app.js?v=3',
  'js/sync.js?v=12',
  'js/draw.js?v=1',
  'js/terminal.js?v=1',
  'js/lina.js?v=6',
  'icons/lina.png',
  'vendor/clerk-auth.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/* نعرض النسخة المحفوظة فورًا، ونحدّثها من الشبكة في الخلفية إن توفّرت. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(req).then((hit) => {
        const fresh = fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone());
          return res;
        }).catch(() => hit);
        return hit || fresh;
      })
    )
  );
});
