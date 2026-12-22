/* التذكيرات على هذا الجهاز. مع تسجيل الدخول يرسلها الخادم حتى والتطبيق مقفل،
   وبدونه تعمل ما دام nooner مفتوحًا فقط. */
(function (root) {
  'use strict';
  var N = root.Nooner, P = root.NoonerPlan, KEY = 'nooner.remind.v1';
  var timer = null, lastSent = null, checked = Date.now(), pushOn = false;

  function wanted() { return localStorage.getItem(KEY) === 'on'; }
  function supported() { return 'Notification' in root && 'serviceWorker' in navigator; }
  function ios() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  /* off | push | local | denied | install | none */
  function status() {
    if (!supported()) return ios() ? 'install' : 'none';
    if (Notification.permission === 'denied') return 'denied';
    if (!wanted() || Notification.permission !== 'granted') return 'off';
    return pushOn ? 'push' : 'local';
  }

  async function call(body) {
    var sync = root.NoonerSync, token = sync ? await sync.token() : null;
    if (!token) return null;
    var res = await fetch(sync.syncUrl().replace(/\/$/, '') + '/api/push', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) throw new Error('push ' + res.status);
    return res.json();
  }
  function bytes(b64) { return Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
  function same(a, b) { a = new Uint8Array(a || []); return a.length === b.length && b.every(function (x, i) { return x === a[i]; }); }

  /* اشتراك الجهاز مربوط بمفتاح الحساب، فعند تغيير الحساب نشترك من جديد. */
  async function subscribe() {
    var reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.pushManager) return null;
    var got = await call({ op: 'key' });
    if (!got) return null;
    var key = bytes(got.key), sub = await reg.pushManager.getSubscription();
    if (sub && !same(sub.options.applicationServerKey, key)) { await sub.unsubscribe(); sub = null; }
    return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  }

  async function send() {
    if (!wanted() || !supported() || Notification.permission !== 'granted') return;
    var items = P.reminders(N.state(), Date.now()), json = JSON.stringify(items);
    if (pushOn && json === lastSent) return;
    try {
      var sub = await subscribe();
      if (!sub) { pushOn = false; return; }
      await call({ op: 'set', sub: sub.toJSON(), items: items });
      pushOn = true; lastSent = json;
    } catch (e) { pushOn = false; /* تعاد المحاولة مع أول تغيير */ }
  }

  function changed() { clearTimeout(timer); timer = setTimeout(send, 4000); }

  async function enable() {
    if (!supported()) return status();
    if (await Notification.requestPermission() !== 'granted') return status();
    localStorage.setItem(KEY, 'on');
    lastSent = null; checked = Date.now();
    await send();
    return status();
  }

  async function drop() {
    try {
      var reg = await navigator.serviceWorker.getRegistration(), sub = reg && reg.pushManager && await reg.pushManager.getSubscription();
      if (sub) { try { await call({ op: 'off', endpoint: sub.endpoint }); } catch (e) { /* إلغاء الاشتراك يكفي */ } await sub.unsubscribe(); }
    } catch (e) { /* لا اشتراك */ }
    pushOn = false; lastSent = null;
  }
  async function disable() { localStorage.removeItem(KEY); clearTimeout(timer); await drop(); return status(); }
  /* قبل تسجيل الخروج: لا نترك تذكيرات الحساب تظهر على جهاز مشترك. */
  function leave() { clearTimeout(timer); return drop(); }

  async function show(item) {
    var reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return false;
    await reg.showNotification(item.title || 'nooner', { body: 'nooner', tag: item.id, icon: 'icons/icon-192.png', data: { page: item.page } });
    return true;
  }

  async function test(title) {
    if (pushOn) {
      var sub = await (await navigator.serviceWorker.getRegistration()).pushManager.getSubscription();
      try { await call({ op: 'test', endpoint: sub.endpoint, title: title }); return true; } catch (e) { return false; }
    }
    return show({ id: 'test', title: title, page: '' });
  }

  /* ونحن مفتوحون: نحسب ما حان منذ آخر فحص. مع الخادم نكتفي به حتى لا يتكرر التنبيه. */
  setInterval(function () {
    var from = checked; checked = Date.now();
    if (status() !== 'local') return;
    P.reminders(N.state(), from).filter(function (x) { return x.at <= checked; }).forEach(function (x) { show(x); N.toast(x.title); });
  }, 15000);

  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) {
    var id = e.data && e.data.openPage, s = N.state();
    if (id && s.pages[id] && root.Core.isLive(s, id)) N.openPage(id);
  });

  root.NoonerRemind = { status: status, enable: enable, disable: disable, leave: leave, changed: changed, test: test };
})(window);
