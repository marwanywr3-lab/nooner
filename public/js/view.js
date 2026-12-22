/* صفحة منشورة للقراءة فقط. لا تلمس ملاحظات الزائر المحفوظة على جهازه. */
(function () {
  'use strict';
  var R = window.NoonerRender, status = document.getElementById('status');
  var slug = new URLSearchParams(location.search).get('p') || '', KEY = 'nooner.read.' + slug;
  var t = function (k) { return window.I18n.t(k); };
  if (matchMedia('(prefers-color-scheme: light)').matches) document.documentElement.dataset.theme = 'light';
  window.I18n.apply(/^ar/i.test(navigator.language) ? 'ar' : 'en');
  status.textContent = t('kn_viewLoading');

  var done = {};
  try { done = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  var load = /^[a-z0-9]{16}$/.test(slug) ? fetch(window.NOONER_CONFIG.syncUrl.replace(/\/$/, '') + '/api/public/' + slug) : Promise.reject();
  load.then(function (res) { if (!res.ok) throw new Error('missing'); return res.json(); }).then(function (doc) {
    window.I18n.apply(doc.lang);
    var pages = doc.pages.map(function (p) {
      return { id: String(p.id), title: String(p.title || ''), blocks: Array.isArray(p.blocks) ? p.blocks : [], props: (Array.isArray(p.props) ? p.props : []).filter(Boolean) };
    });
    var r = R.reader({
      pages: pages,
      isDone: function (p) { return done[p.id] === true; },
      setDone: function (p, v) { done[p.id] = v; try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {} },
      onPage: function (p) { document.title = (p.title || t('untitled')) + ' · nooner'; },
      footer: function () { var a = R.el('a', '', t('kn_madeWith')); a.href = './'; return R.el('footer', 'rd-foot', a); }
    });
    status.remove();
    document.body.appendChild(r.node);
  }).catch(function () { status.textContent = t('kn_viewMissing'); });
})();
