/* يخزّن التطبيق على الجهاز: الزيارة الثانية وما بعدها لا تحتاج شبكة.
   عند تغيير أي ملف من الواجهة، ارفع رقم CACHE ليحمّل الجميع النسخة الجديدة. */
const CACHE = 'nooner-v25';
const FILES = [
  './',
  'index.html',
  'styles.css?v=11',
  'config.js',
  'js/i18n.js?v=7',
  'js/icons.js?v=7',
  'js/core.js?v=5',
  'js/laser.js?v=1',
  'js/render.js?v=1',
  'js/blocks.js?v=4',
  'js/board.js?v=2',
  'js/app.js?v=7',
  'js/knowledge.js?v=4',
  'js/sync.js?v=12',
  'js/draw.js?v=4',
  'js/actions.js?v=1',
  'js/lina.js?v=7',
  'view.html',
  'js/view.js?v=1',
  'vendor/katex.min.js?v=1',
  'icons/lina.png',
  'vendor/clerk-auth.js',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

/* نتجاوز ذاكرة المتصفح المؤقتة، وإلا حفظنا صفحة قديمة مع إصدار جديد. */
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  /* صفحة العرض العام ملف واحد مهما كان الرابط، فلا نخزن نسخة لكل رابط. */
  const key = new URL(req.url).pathname.endsWith('/view.html') ? 'view.html' : req;
  event.respondWith(
    caches.open(CACHE).then((cache) =>
      cache.match(key).then((hit) => {
        const fresh = (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req)).then((res) => {
          if (res.ok) cache.put(key, res.clone());
          return res;
        }).catch(() => hit);
        return hit || fresh;
      })
    )
  );
});
