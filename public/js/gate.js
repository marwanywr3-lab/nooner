/* الدخول إجباري: التطبيق لا يفتح إلا لمن سجّل دخوله على هذا الجهاز، وغيره يذهب للصفحة الرئيسية.
   بعد أول دخول تبقى العلامة محفوظة، فيعمل التطبيق بلا إنترنت. الملف يُستعمل في الصفحتين. */
(function (root) {
  'use strict';
  var IN = 'nooner.in', OWNER = 'nooner.owner', NEXT = 'nooner.next';
  var PRIVATE = ['nooner.v1', 'daftar.v1', 'nooner.lina.v2', 'nooner.lina.v1', 'nooner.remind.v1', 'nooner.correct.v1'];

  function move(store, from, to) {
    var value = store.getItem(from);
    if (value === null) return;
    store.removeItem(from); /* قبل النسخ، كي لا تمتلئ المساحة بنسختين */
    try { store.setItem(to, value); } catch (e) { store.setItem(from, value); throw e; }
  }

  /* حساب مختلف على نفس الجهاز: نضع بيانات صاحب الحساب السابق جانبًا حتى لا تختلط بحساب غيره.
     من كان يكتب بلا حساب تنتقل صفحاته إلى أول حساب يدخل. */
  function claim(store, id) {
    var owner = store.getItem(OWNER);
    if (owner && owner !== id) {
      PRIVATE.forEach(function (k) { move(store, k, k + '@' + owner); });
      PRIVATE.forEach(function (k) { move(store, k + '@' + id, k); });
    }
    store.setItem(OWNER, id);
    store.setItem(IN, '1');
  }

  function owned(store, id) { return store.getItem(OWNER) === id; }
  function leave(store) { store.removeItem(IN); }

  var api = { claim: claim, owned: owned, leave: leave, IN: IN, OWNER: OWNER, NEXT: NEXT };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.NoonerGate = api;

  api.on = !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && location.protocol !== 'file:';
  api.out = function () { if (api.on) location.replace('welcome.html'); };
  if (!api.on || document.documentElement.hasAttribute('data-welcome')) return;
  var ok = false;
  try { ok = localStorage.getItem(IN) === '1'; } catch (e) { /* التخزين ممنوع */ }
  if (ok) return;
  var rest = location.search + location.hash;
  document.documentElement.style.visibility = 'hidden';
  /* روابط الدخول نفسها (Clerk) تمر كما هي، وغيرها نرجع إليه بعد الدخول. */
  if (/clerk/i.test(rest)) location.replace('welcome.html' + rest);
  else { try { if (rest) sessionStorage.setItem(NEXT, rest); } catch (e) { /* نفتح الصفحة الأولى */ } location.replace('welcome.html'); }
  document.write('<plaintext style="display:none">'); /* بقية الصفحة لا تُنفّذ، فلا تُنشأ صفحة ترحيب بلا حساب */
})(typeof window !== 'undefined' ? window : globalThis);
