/* يخزّن التطبيق على الجهاز: الزيارة الثانية وما بعدها لا تحتاج شبكة.
   عند تغيير أي ملف من الواجهة، ارفع رقم CACHE ليحمّل الجميع النسخة الجديدة. */
const CACHE = 'nooner-v36';
/* مكتبة PDF كبيرة ولا تتغير، فلها مخزن يبقى بين الإصدارات ولا تُحمّل إلا عند أول ملف. غيّر الرقم عند تحديثها. */
const LIB = 'nooner-pdf-1';
const FILES = [
  './',
  'index.html',
  'styles.css?v=19',
  'config.js',
  'js/i18n.js?v=9',
  'js/icons.js?v=9',
  'js/core.js?v=9',
  'js/plan.js?v=2',
  'js/laser.js?v=1',
  'js/render.js?v=1',
  'js/blocks.js?v=4',
  'js/board.js?v=4',
  'js/app.js?v=14',
  'js/knowledge.js?v=7',
  'js/safe.js?v=3',
  'js/remind.js?v=1',
  'js/day.js?v=4',
  'js/temp.js?v=3',
  'js/bookcore.js?v=1',
  'js/bookstore.js?v=1',
  'js/bookexport.js?v=1',
  'js/book.js?v=1',
  'js/tour.js?v=1',
  'js/sync.js?v=17',
  'js/draw.js?v=7',
  'js/actions.js?v=3',
  'js/lina.js?v=8',
  'js/gate.js?v=3',
  'welcome.html',
  'privacy.html',
  'terms.html',
  'site.css?v=1',
  'js/site.js?v=2',
  'fonts/alexandria-arabic-wght-normal.woff2',
  'fonts/alexandria-latin-wght-normal.woff2',
  'view.html',
  'js/view.js?v=1',
  'vendor/katex.min.js?v=1',
  'icons/lina.png',
  'vendor/clerk-auth.js',
  'manifest.webmanifest',
  'icons/logo.svg?v=1',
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
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key !== LIB).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/* نعرض النسخة المحفوظة فورًا، ونحدّثها من الشبكة في الخلفية إن توفّرت. */
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (new URL(req.url).pathname.includes('/vendor/pdf/')) {
    event.respondWith(caches.open(LIB).then((cache) => cache.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }))));
    return;
  }
  /* صفحة العرض العام ملف واحد مهما كان الرابط، فلا نخزن نسخة لكل رابط. */
  const path = new URL(req.url).pathname;
  const key = path.endsWith('/view.html') ? 'view.html' : req.mode === 'navigate' && new URL(self.registration.scope).pathname === path ? './' : req;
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

/* التذكيرات: الخادم يرسل عنوان المهمة ومعرّف صفحتها مشفرين لهذا الجهاز. */
self.addEventListener('push', (event) => {
  let x = {};
  try { x = event.data.json(); } catch { /* رسالة بلا محتوى */ }
  event.waitUntil(self.registration.showNotification(x.title || 'nooner', { body: 'nooner', tag: x.id, icon: 'icons/icon-192.png', data: { page: x.page } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const page = (event.notification.data || {}).page || '';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list.find((c) => !new URL(c.url).pathname.endsWith('/view.html'));
    if (!open) return self.clients.openWindow('./' + (page ? '#' + page : '?day'));
    if (page) open.postMessage({ openPage: page });
    return open.focus();
  }));
});
