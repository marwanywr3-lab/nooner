/* الصفحة الرئيسية: اللغة، والشبكة التفاعلية، وتسجيل الدخول، والتثبيت. */
(function () {
  'use strict';
  var doc = document.documentElement, $ = function (s) { return document.querySelector(s); }, all = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------- اللغة ---------- */
  function language(next) {
    doc.lang = next; doc.dir = next === 'ar' ? 'rtl' : 'ltr';
    document.title = doc.getAttribute('data-title-' + next);
    all('img[data-shot]').forEach(function (i) { i.src = 'shots/' + next + '-' + i.dataset.shot + '.webp?v=1'; i.alt = i.getAttribute('data-alt-' + next); });
  }
  language(doc.lang === 'ar' ? 'ar' : 'en');
  $('#lang').addEventListener('click', function () {
    language(doc.lang === 'ar' ? 'en' : 'ar');
    try { localStorage.setItem('nooner.lang', doc.lang); } catch (e) { /* لهذه الزيارة فقط */ }
  });

  var bar = $('#say'), hide;
  function say(en, ar) { bar.textContent = doc.lang === 'ar' ? ar : en; bar.hidden = false; clearTimeout(hide); hide = setTimeout(function () { bar.hidden = true; }, 6000); }

  if ('serviceWorker' in navigator && window.NoonerGate && NoonerGate.on) addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  if (!doc.hasAttribute('data-welcome')) return;

  /* ---------- الشبكة: تنحني نحو المؤشر وتتموج مع الضغط، وتتوقف تمامًا عند السكون ---------- */
  (function () {
    var c = $('#grid'), x = c.getContext('2d'), GAP = 54, R = 210, W = 0, H = 0, cols, rows, pts = [], waves = [], mouse = null, busy = false;
    function size() {
      var d = Math.min(devicePixelRatio || 1, 2);
      W = c.clientWidth; H = c.clientHeight;
      c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
      cols = Math.ceil(W / GAP) + 1; rows = Math.ceil(H / GAP) + 1; pts = [];
      for (var r = 0; r < rows; r++) for (var i = 0; i < cols; i++) pts.push({ hx: i * GAP, hy: r * GAP, x: i * GAP, y: r * GAP, vx: 0, vy: 0, glow: 0 });
      wake();
    }
    function step(now) {
      var moving = false;
      waves = waves.filter(function (w) { return now - w.t < 1500; });
      pts.forEach(function (p) {
        var tx = p.hx, ty = p.hy, glow = 0;
        if (mouse) {
          var dx = mouse.x - p.hx, dy = mouse.y - p.hy, d = Math.sqrt(dx * dx + dy * dy);
          if (d < R) { var f = 1 - d / R; f *= f; tx += dx * f * .55; ty += dy * f * .55; glow = f; }
        }
        waves.forEach(function (w) {
          var a = p.hx - w.x, b = p.hy - w.y, d = Math.sqrt(a * a + b * b) || 1, age = (now - w.t) / 1500, near = 1 - Math.abs(d - age * 900) / 110;
          if (near > 0) { near *= (1 - age); tx += a / d * near * 26; ty += b / d * near * 26; glow = Math.max(glow, near * .8); }
        });
        p.vx = (p.vx + (tx - p.x) * .14) * .74; p.vy = (p.vy + (ty - p.y) * .14) * .74;
        p.x += p.vx; p.y += p.vy; p.glow += (glow - p.glow) * .16;
        if (Math.abs(p.vx) + Math.abs(p.vy) > .02 || Math.abs(glow - p.glow) > .004) moving = true;
      });
      return moving || waves.length > 0;
    }
    function draw() {
      x.clearRect(0, 0, W, H);
      x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.055)'; x.beginPath();
      var hot = [];
      function link(a, b) { var g = (a.glow + b.glow) / 2; if (g > .02) hot.push([a, b, g]); else { x.moveTo(a.x, a.y); x.lineTo(b.x, b.y); } }
      for (var r = 0; r < rows; r++) for (var i = 0; i < cols; i++) { var n = r * cols + i; if (i < cols - 1) link(pts[n], pts[n + 1]); if (r < rows - 1) link(pts[n], pts[n + cols]); }
      x.stroke();
      hot.forEach(function (h) { x.strokeStyle = 'rgba(245,166,35,' + Math.min(.75, .07 + h[2] * .9) + ')'; x.lineWidth = 1 + h[2]; x.beginPath(); x.moveTo(h[0].x, h[0].y); x.lineTo(h[1].x, h[1].y); x.stroke(); });
      pts.forEach(function (p) { if (p.glow < .04) return; x.fillStyle = 'rgba(255,214,140,' + Math.min(1, p.glow * 1.4) + ')'; x.beginPath(); x.arc(p.x, p.y, 1 + p.glow * 2.4, 0, 7); x.fill(); });
    }
    function frame(now) { var more = step(now) && !document.hidden; draw(); if (more) requestAnimationFrame(frame); else busy = false; }
    function wake() { if (calm) { draw(); return; } if (!busy) { busy = true; requestAnimationFrame(frame); } }
    function at(e) { var b = c.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top, t: performance.now() }; }
    size();
    var last = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== last) { last = innerWidth; size(); } });
    if (calm) return;
    addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; var p = at(e); if (p.y > H + R) { if (!mouse) return; mouse = null; } else mouse = p; wake(); }, { passive: true });
    doc.addEventListener('pointerleave', function () { mouse = null; wake(); });
    addEventListener('pointerdown', function (e) { var p = at(e); if (p.y < H) { waves.push(p); wake(); } }, { passive: true });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) wake(); });
    setTimeout(function () { waves.push({ x: W / 2, y: 210, t: performance.now() }); wake(); }, 500);
  })();

  /* ---------- إمالة الصورة وضوء البطاقات ---------- */
  if (!calm && matchMedia('(hover: hover)').matches) {
    var tilt = $('.tilt'), bento = $('.bento');
    $('.hero').addEventListener('pointermove', function (e) {
      tilt.style.setProperty('--ry', ((e.clientX / innerWidth - .5) * 7).toFixed(2) + 'deg');
      tilt.style.setProperty('--rx', (5 - (e.clientY / innerHeight - .5) * 6).toFixed(2) + 'deg');
    });
    bento.addEventListener('pointermove', function (e) { all('.cell').forEach(function (n) { var b = n.getBoundingClientRect(); n.style.setProperty('--mx', e.clientX - b.left + 'px'); n.style.setProperty('--my', e.clientY - b.top + 'px'); }); });
    bento.addEventListener('pointerleave', function () { all('.cell').forEach(function (n) { n.style.setProperty('--mx', '-400px'); n.style.setProperty('--my', '-400px'); }); });
  }

  /* ---------- الصفحات المكتوبة على هذا الجهاز قبل أن يصير الدخول إجباريًا ---------- */
  (function () {
    if (read(NoonerGate.OWNER)) return;
    var raw = read('nooner.v1') || read('daftar.v1'), n = 0;
    try { var pages = JSON.parse(raw).pages; n = Object.keys(pages).filter(function (id) { return !pages[id].trashedAt; }).length; } catch (e) { return; }
    if (!n) return;
    all('[data-n]').forEach(function (s) { s.textContent = n; });
    $('#kept').hidden = false;
    all('.copy').forEach(function (b) { b.addEventListener('click', function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' })); a.download = 'nooner-backup.json'; a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    }); });
  })();

  /* ---------- الدخول ---------- */
  var cfg = window.NOONER_CONFIG || {}, clerk = null, loading = null, gone = false;
  function enter() {
    if (gone || !clerk || !clerk.user) return;
    try { NoonerGate.claim(localStorage, clerk.user.id); } catch (e) {
      say('This browser is blocking storage or is full, so nooner cannot open.', 'المتصفح يمنع التخزين أو مساحته ممتلئة، فما يقدر nooner يفتح.');
      return;
    }
    gone = true;
    var next = '';
    try { next = sessionStorage.getItem(NoonerGate.NEXT) || ''; sessionStorage.removeItem(NoonerGate.NEXT); } catch (e) { /* الصفحة الأولى */ }
    location.replace('./' + next);
  }
  /* نافذة الدخول تأخذ اسمها من حساب Clerk المشترك مع مشاريع أخرى، فنكتب اسم nooner هنا. */
  function words() {
    if (doc.lang !== 'ar') return { signIn: { start: { title: 'Sign in to nooner' } }, signUp: { start: { title: 'Create your nooner account' } } };
    return {
      socialButtonsBlockButton: 'المتابعة عبر {{provider|titleize}}', dividerText: 'أو', formButtonPrimary: 'متابعة', backButton: 'رجوع',
      formFieldLabel__emailAddress: 'البريد الإلكتروني', formFieldInputPlaceholder__emailAddress: 'اكتب بريدك الإلكتروني',
      formFieldLabel__password: 'كلمة المرور', formFieldInputPlaceholder__password: 'اكتب كلمة المرور', formFieldAction__forgotPassword: 'نسيت كلمة المرور؟',
      signIn: { start: { title: 'سجّل دخولك إلى nooner', subtitle: 'أهلًا بك، ادخل عشان تكمل', actionText: 'ما عندك حساب؟', actionLink: 'أنشئ حسابًا' }, password: { title: 'اكتب كلمة المرور', subtitle: 'كلمة مرور حسابك' } },
      signUp: { start: { title: 'أنشئ حسابك في nooner', subtitle: 'اكتب بياناتك عشان تبدأ', actionText: 'عندك حساب؟', actionLink: 'سجّل دخولك' } }
    };
  }
  function load() {
    return loading || (loading = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'vendor/clerk-auth.js?v=9'; s.onload = ok; s.onerror = no; document.head.appendChild(s);
    }).then(async function () {
      clerk = window.NoonerClerk.create(cfg.clerkKey);
      await clerk.load({ ui: { ClerkUI: window.NoonerClerk.UI }, localization: words() });
      clerk.addListener(enter);
      enter();
    }).catch(function (e) { loading = null; clerk = null; throw e; }));
  }
  function busy(on) { all('.signin').forEach(function (b) { b.setAttribute('aria-busy', on); }); }
  all('.signin').forEach(function (b) { b.addEventListener('click', async function () {
    busy(true);
    try {
      await load();
      if (clerk.user) enter();
      else { var here = location.origin + location.pathname; clerk.openSignIn({ fallbackRedirectUrl: here, signUpFallbackRedirectUrl: here }); }
    } catch (e) { say('Sign-in did not load. Check your connection and try again.', 'ما فتح تسجيل الدخول. تأكد من الاتصال وحاول مرة ثانية.'); }
    busy(false);
  }); });
  addEventListener('load', function () { setTimeout(function () { load().catch(function () {}); }, 400); });

  /* ---------- التثبيت ---------- */
  var ask = null, ua = navigator.userAgent, touchMac = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  var mine = /iPhone|iPad|iPod/.test(ua) || touchMac ? 'iphone' : /Android/.test(ua) ? 'android' : /Mac/.test(ua) ? 'mac' : 'windows';
  function pick(name) {
    all('.device').forEach(function (d) { d.setAttribute('aria-pressed', d.dataset.os === name); });
    all('[data-steps]').forEach(function (s) { s.hidden = s.dataset.steps !== name; });
  }
  pick(mine);
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', function () { ask = null; say('nooner is installed. Open it from your apps.', 'تثبّت nooner. افتحه من تطبيقاتك.'); });
  all('.device').forEach(function (d) { d.addEventListener('click', function () {
    pick(d.dataset.os);
    if (d.dataset.os === mine && ask) { ask.prompt(); ask = null; }
  }); });
})();
