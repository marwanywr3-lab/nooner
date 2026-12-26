/* المزامنة بين الأجهزة عبر حساب Clerk. بدون مفتاح Clerk في config.js يبقى التطبيق محليًا فقط.
   الدمج: لكل صفحة تفوز النسخة الأحدث (updatedAt)، والقائمة تأخذ اتحاد الصفحات من الجهازين. */
(function (root) {
  function merge(local, remote) {
    var pages = {};
    var ids = Object.keys(local.pages || {}).concat(Object.keys(remote.pages || {}));
    ids.forEach(function (id) {
      if (pages[id]) return;
      var a = (local.pages || {})[id], b = (remote.pages || {})[id];
      if (!a) pages[id] = b;
      else if (!b) pages[id] = a;
      else if ((b.updatedAt || 0) === (a.updatedAt || 0) && b.lock && !a.lock) pages[id] = b; /* نسخة قديمة من التطبيق أسقطت القفل */
      else if ((b.updatedAt || 0) === (a.updatedAt || 0) && b.expiresAt && !a.expiresAt) pages[id] = b;
      else pages[id] = (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
    });
    var order = [];
    (local.order || []).concat(remote.order || []).forEach(function (id) {
      if (pages[id] && order.indexOf(id) < 0) order.push(id);
    });
    Object.keys(pages).forEach(function (id) { if (order.indexOf(id) < 0) order.push(id); });
    var flags = Object.assign({}, remote.flags || {}, local.flags || {});
    Object.keys(flags).forEach(function (k) { flags[k] = !!(local.flags || {})[k] || !!(remote.flags || {})[k]; });
    var currentId = pages[local.currentId] ? local.currentId : order[0] || null;
    var tabs = (local.tabs || []).filter(function (id) { return pages[id]; });
    return Object.assign({}, local, { pages: pages, order: order, currentId: currentId, tabs: tabs, flags: flags });
  }

  /* الدفاتر وملفات PDF تبقى على جهازها: لا تُرفع صفحاتها، ولا تختفي عند استقبال نسخة الخادم. */
  function shared(state) {
    var pages = state.pages || {}, ids = Object.keys(pages).filter(function (id) { return pages[id] && pages[id].book; });
    if (!ids.length) return state;
    var out = Object.assign({}, state, { pages: Object.assign({}, pages) }), stays = function (id) { return ids.indexOf(id) < 0; };
    ids.forEach(function (id) { delete out.pages[id]; });
    out.order = (state.order || []).filter(stays);
    out.tabs = (state.tabs || []).filter(stays);
    if (!stays(state.currentId)) out.currentId = out.order[0] || null;
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { merge: merge, shared: shared }; return; }
  if (!root.NOONER_CONFIG || !root.NOONER_CONFIG.clerkKey) return;

  var cfg = root.NOONER_CONFIG;
  var clerk = null, version = null, lastJson = null, timer = null, pushing = false, again = false;
  var button = document.getElementById('accountBtn');
  var label = document.getElementById('accountName');

  /* الدخول إجباري (gate.js). null وحدها تعني خروجًا مؤكدًا، وundefined حالة عابرة أثناء تبديل الجلسة. */
  var gate = root.NoonerGate && root.NoonerGate.on ? root.NoonerGate : null;
  function left() {
    if (!gate || !clerk.client || clerk.user !== null || navigator.onLine === false) return;
    gate.leave(localStorage);
    gate.out();
  }

  function api() { return cfg.syncUrl.replace(/\/$/, '') + '/api/state'; }
  function state() { return root.Core.sealed(root.Nooner.state()); }

  function show() {
    if (!button) return;
    button.hidden = false;
    var user = clerk && clerk.user;
    label.textContent = user ? (user.username || (user.primaryEmailAddress && user.primaryEmailAddress.emailAddress) || 'nooner') : 'Sign in';
    var out = document.getElementById('signOutBtn');
    if (out) out.hidden = !user;
  }

  var signOut = document.getElementById('signOutBtn');
  if (signOut) {
    signOut.addEventListener('click', async function () {
      if (!clerk) return;
      clearTimeout(timer);
      if (root.NoonerRemind) await root.NoonerRemind.leave();
      if (gate) gate.leave(localStorage);
      await clerk.signOut();
      show();
      if (gate) gate.out();
    });
  }

  function headers(token) { return { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }; }

  async function token() { return clerk.session.getToken(); }

  async function push() {
    timer = null; /* وإلا بقي الجهاز بعد أول تعديل لا يستقبل تغييرات الأجهزة الأخرى حتى يُعاد فتحه */
    if (!clerk || !clerk.session) return;
    if (pushing) { again = true; return; }
    var s = shared(state()), json = JSON.stringify(s);
    if (json === lastJson) return;
    pushing = true;
    try {
      var res = await fetch(api(), { method: 'PUT', headers: headers(await token()), body: JSON.stringify({ state: s, baseVersion: version }) });
      if (res.status === 409) {
        var doc = await res.json();
        version = doc.version;
        root.Nooner.replace(merge(state(), doc.state || {}));
        lastJson = null;
        pushing = false;
        return push();
      }
      if (!res.ok) throw new Error('sync ' + res.status);
      var saved = await res.json();
      version = saved.version;
      lastJson = json;
      /* الخادم رفض ملاحظات انتهت مدتها (عادت من نسخة قديمة): نحذفها هنا أيضًا. */
      if (saved.expired && root.NoonerTemp) root.NoonerTemp.expire(saved.expired);
    } catch (e) {
      /* نعيد المحاولة مع التغيير القادم */
    } finally {
      pushing = false;
      if (again) { again = false; clearTimeout(timer); timer = setTimeout(push, 1500); }
    }
  }

  async function pull() {
    var res = await fetch(api(), { headers: headers(await token()) });
    if (!res.ok) throw new Error('sync ' + res.status);
    var doc = await res.json();
    version = doc.version;
    var local = state();
    root.Nooner.replace(doc.state ? merge(local, doc.state) : local);
    lastJson = null;
    await push();
  }

  async function onSignedIn() {
    if (gate && !gate.owned(localStorage, clerk.user.id)) { gate.leave(localStorage); gate.out(); return; }
    show();
    try { await pull(); } catch (e) { /* يعمل محليًا وتعاد المحاولة مع أول تغيير */ }
    if (root.NoonerRemind) root.NoonerRemind.changed();
  }

  root.NoonerSync = {
    /* رمز الجلسة لاستدعاء خدمات الـ Worker (مثل LINA)، أو null إذا لم يسجل الدخول. */
    token: function () {
      return clerk && clerk.session ? clerk.session.getToken() : Promise.resolve(null);
    },
    syncUrl: function () { return cfg.syncUrl; },
    changed: function () {
      if (!clerk || !clerk.session) return;
      clearTimeout(timer);
      timer = setTimeout(push, 1500);
    }
  };

  button.addEventListener('click', function () {
    if (!clerk) return;
    if (clerk.user) clerk.openUserProfile();
    else clerk.openSignIn({});
  });

  function loadScript(src, attrs) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.async = true;
      Object.keys(attrs || {}).forEach(function (k) { s.setAttribute(k, attrs[k]); });
      s.onload = resolve;
      s.onerror = reject;
      s.src = src;
      document.head.appendChild(s);
    });
  }

  /* Clerk مع واجهته الجاهزة (نافذة الدخول وصفحة الحساب) في ملف واحد. */
  loadScript('vendor/clerk-auth.js?v=9').then(async function () {
    clerk = root.NoonerClerk.create(cfg.clerkKey);
    await clerk.load({ ui: { ClerkUI: root.NoonerClerk.UI } });
    show();
    clerk.addListener(function () {
      show();
      if (clerk.user && !root.NoonerSync.started) { root.NoonerSync.started = true; onSignedIn(); }
      if (!clerk.user) { root.NoonerSync.started = false; version = null; lastJson = null; left(); }
    });
    if (clerk.user) { root.NoonerSync.started = true; onSignedIn(); } else left();
  }).catch(function () { show(); });

  root.addEventListener('online', function () { root.NoonerSync.changed(); });

  /* سحب التغييرات من الأجهزة الأخرى: عند رجوع الصفحة للظهور، وكل 30 ثانية.
     نتجنب السحب أثناء الكتابة أو وجود تغيير لم يُرفع بعد، حتى لا نستبدل ما تكتبه الآن. */
  function pullIfIdle() {
    if (!clerk || !clerk.session || pushing || timer) return;
    var el = document.activeElement;
    if (el && el.isContentEditable) return;
    pull().catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pullIfIdle(); });
  root.addEventListener('focus', pullIfIdle);
  setInterval(pullIfIdle, 30000);
})(typeof window !== 'undefined' ? window : globalThis);
