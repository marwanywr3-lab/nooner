/* الملاحظات المؤقتة: صفحة لها مدة من 30 دقيقة إلى 7 أيام، ثم تُحذف نهائيًا. */
(function () {
  'use strict';
  var N = window.Nooner, C = window.Core, B = window.NoonerBlocks, el = B.el;
  var T = {
    ar: {
      title: 'ملاحظة مؤقتة', create: 'إنشاء', save: 'حفظ', keep: 'اجعلها دائمة', change: 'مدة الحذف التلقائي', custom: 'مدة أخرى', m: 'دقيقة', h: 'ساعة', d: 'يوم',
      m30: '30 دقيقة', h1: 'ساعة', h6: '6 ساعات', d1: 'يوم', d3: '3 أيام', d7: '7 أيام',
      warn: 'بعد انتهاء المدة تُحذف نهائيًا: لا مهملات ولا سجل نسخ. الصفحات الفرعية لا تُحذف.', range: 'اختر مدة من 30 دقيقة إلى 7 أيام.',
      left: 'تُحذف بعد {t}', gone: 'انتهت مدة الملاحظة وانحذفت.', kept: 'صارت ملاحظة دائمة.', set: 'ستُحذف بعد {t}', pub: 'هذه الصفحة منشورة للعامة. أوقف نشرها قبل جعلها مؤقتة.', soon: 'أقل من دقيقة'
    },
    en: {
      title: 'Temporary note', create: 'Create', save: 'Save', keep: 'Keep it permanently', change: 'Auto-delete time', custom: 'Other', m: 'minutes', h: 'hours', d: 'days',
      m30: '30 minutes', h1: '1 hour', h6: '6 hours', d1: '1 day', d3: '3 days', d7: '7 days',
      warn: 'When the time is up it is deleted for good: no trash and no page history. Subpages are not deleted.', range: 'Choose between 30 minutes and 7 days.',
      left: 'Deletes in {t}', gone: 'The note expired and was deleted.', kept: 'It is now a permanent note.', set: 'It will be deleted in {t}', pub: 'This page is public. Unpublish it before making it temporary.', soon: 'less than a minute'
    }
  };
  function t(k, v) { return T[window.I18n.lang()][k].replace('{t}', v || ''); }
  var UNIT = { m: 60000, h: 3600000, d: 86400000 };
  var PRESETS = [['m30', 30 * UNIT.m], ['h1', UNIT.h], ['h6', 6 * UNIT.h], ['d1', UNIT.d], ['d3', 3 * UNIT.d], ['d7', 7 * UNIT.d]];

  /* أكبر وحدتين تكفيان: "يومان و3 ساعات" أو "29 دقيقة". */
  function span(ms) {
    if (ms < UNIT.m) return t('soon');
    var min = Math.ceil(ms / UNIT.m), d = Math.floor(min / 1440), h = Math.floor(min % 1440 / 60), m = min % 60;
    var lang = window.I18n.lang() === 'ar' ? 'ar-u-nu-latn' : 'en';
    var one = function (n, unit) { return new Intl.NumberFormat(lang, { style: 'unit', unit: unit, unitDisplay: 'long' }).format(n); };
    var parts = d ? [one(d, 'day'), h && one(h, 'hour')] : h ? [one(h, 'hour'), m && one(m, 'minute')] : [one(m, 'minute')];
    return parts.filter(Boolean).join(window.I18n.lang() === 'ar' ? ' و' : ', ');
  }

  /* page = null لإنشاء ملاحظة جديدة. */
  function ask(page) {
    if (document.querySelector('.wk-modal')) return;
    if (page && page.pub) { N.toast(t('pub')); return; }
    var chosen = PRESETS[3][1], id = page && page.id;
    var num = el('input', { type: 'number', min: '1', inputmode: 'numeric', 'aria-label': t('custom'), placeholder: t('custom') });
    var unit = el('select', { 'aria-label': t('custom') }, ['m', 'h', 'd'].map(function (u) { return el('option', { value: u, text: t(u) }); }));
    var err = el('p', { class: 'late', role: 'alert' });
    var picks = PRESETS.map(function (p) {
      return el('button', { class: 'wk-btn', text: t(p[0]), onclick: function () { chosen = p[1]; num.value = ''; mark(); } });
    });
    var mark = function () { picks.forEach(function (b, i) { var on = !num.value && PRESETS[i][1] === chosen; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); err.textContent = ''; };
    num.addEventListener('input', mark);
    var apply = function () {
      var ms = num.value ? Number(num.value) * UNIT[unit.value] : chosen;
      if (!(ms >= C.TEMP_MIN && ms <= C.TEMP_MAX)) { err.textContent = t('range'); num.focus(); return; }
      modal.close();
      var until = Date.now() + ms;
      if (!id) { N.addPage({ title: '', icon: 'timer', expiresAt: until }); return; }
      set(id, until);
      N.toast(t('set', span(ms)));
    };
    var actions = [el('button', { class: 'btn primary', text: t(page ? 'save' : 'create'), onclick: apply })];
    if (page && page.expiresAt) actions.push(el('button', { class: 'btn', text: t('keep'), onclick: function () { modal.close(); set(id, 0); N.toast(t('kept')); } }));
    var modal = B.modal(t(page ? 'change' : 'title'), [el('div', { class: 'due-quick' }, picks), el('div', { class: 'due-row' }, [num, unit]), el('p', { class: 'muted', text: t('warn') }), err], actions);
    mark();
  }

  function set(id, until) {
    var p = N.state().pages[id];
    if (!p) return;
    if (until) { p.expiresAt = until; if (window.NoonerSafe) window.NoonerSafe.drop(id); } else delete p.expiresAt;
    p.updatedAt = Date.now();
    N.save(); N.render();
  }

  var chip = el('button', { id: 'tempChip', hidden: '', icon: 'timer', size: 15, onclick: function () { var p = N.current(); if (p.expiresAt) ask(p); } }, [el('span', {})]);
  document.getElementById('title').after(chip);
  function show(page) {
    chip.hidden = !page.expiresAt;
    if (page.expiresAt) chip.lastChild.textContent = t('left', span(page.expiresAt - Date.now()));
  }

  /* نحذف ما انتهت مدته ونحن مفتوحون. التحميل والمزامنة يحذفانه أيضًا عبر Core.normalize. */
  function sweep() {
    var s = N.state(), now = Date.now();
    var due = s.order.filter(function (id) { return s.pages[id].expiresAt && s.pages[id].expiresAt <= now; });
    if (!due.length) { show(N.current()); return; }
    var here = due.indexOf(s.currentId) >= 0;
    if (here && document.activeElement && document.activeElement.closest('#page, #board')) document.activeElement.blur();
    C.purgeExpired(s, now).forEach(function (id) { N.forget(id); if (window.NoonerSafe) window.NoonerSafe.drop(id); });
    N.saveNow(); N.render();
    N.toast(t('gone'));
  }
  setInterval(sweep, 10000);
  function expire(ids) {
    ids.forEach(function (id) { var p = N.state().pages[id]; if (p) p.expiresAt = 1; });
    sweep();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sweep(); });

  document.getElementById('tempBtn').addEventListener('click', function () { ask(null); });

  window.NoonerTemp = {
    ask: ask, show: show, expire: expire,
    menu: function (p) { return p.book ? [] : [{ label: t('change'), icon: 'timer', run: function () { ask(p); } }]; },
    commands: function () { return [{ label: t('title'), icon: 'timer', run: function () { ask(null); } }]; }
  };
  show(N.current());
})();
