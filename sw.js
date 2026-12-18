/* يخزّن التطبيق على الجهاز: الزيارة الثانية وما بعدها لا تحتاج شبكة.
   عند تغيير أي ملف من الواجهة، ارفع رقم CACHE ليحمّل الجميع النسخة الجديدة. */
const CACHE = 'nooner-v16';
const FILES = [
  './',
  'index.html',
  'styles.css?v=3',
  'config.js',
  'js/i18n.js',
  'js/icons.js',
  'js/core.js',
  'js/app.js',
  'js/sync.js',
  'js/lina.js',
  'js/draw.js',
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
