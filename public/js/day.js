/* "يومي": مهام اليوم والمتأخرة والقادمة من كل الصفحات، والالتقاط السريع، وتحديد مواعيد المهام. */
(function () {
  'use strict';
  var N = window.Nooner, C = window.Core, P = window.NoonerPlan, B = window.NoonerBlocks, R = window.NoonerRemind, el = B.el;
  var T = {
    en: {
      day: 'My Day', late: 'Overdue', today: 'Today', soon: 'Next 7 days', none: 'No date', empty: 'Nothing due today.', add: 'Add a task: call Sara tomorrow at 5pm', addBtn: 'Add', capture: 'Quick capture', task: 'Task', note: 'Note', save: 'Save',
      write: 'Write it now, sort it later', saved: 'Saved to {p}', inbox: 'Inbox', openInbox: 'Inbox', due: 'Date and repeat', date: 'Date', time: 'Time', rep: 'Repeat', r_: 'Does not repeat', r_day: 'Every day', r_week: 'Every week', r_month: 'Every month', r_year: 'Every year', clear: 'Remove date', setDate: 'Set a date',
      noTime: 'Without a time, the reminder comes at 9:00 AM.', tomorrow: 'Tomorrow', yesterday: 'Yesterday', nextOn: 'Done. Next: {d}', done: 'Done', undo: 'Undo', noDone: 'Open the page to update this row.', more: '{n} more on their pages', finish: 'Complete {x}',
      rem: 'Reminders', remOn: 'Turn on', remOff: 'Turn off', remTest: 'Send a test', remSent: 'Test sent.', remFail: 'The test could not be sent. Try again.',
      st_off: 'Get an alert when a task is due.', st_push: 'On. Alerts arrive on this device even when nooner is closed.', st_local: 'On, but only while nooner is open. Sign in to get alerts when it is closed.', st_denied: 'Blocked in the browser. Allow notifications for this site, then try again.', st_install: 'On iPhone, add nooner to the Home Screen first, then open it from there.', st_none: 'This browser does not support notifications.',
      lina: 'Turn into tasks with LINA', linaAsk: 'Turn the open page into clear tasks. Add them at the end of the same page under a "Tasks" heading, each on its own line starting with - [ ]. Add @due with the date, the time and the repeat only where the text mentions them. Do not change the rest.'
    },
    ar: {
      day: 'يومي', late: 'متأخرة', today: 'اليوم', soon: 'الأيام السبعة القادمة', none: 'بلا موعد', empty: 'لا شيء مستحق اليوم.', add: 'أضف مهمة: أكلم سارة بكرة الساعة 5', addBtn: 'إضافة', capture: 'التقاط سريع', task: 'مهمة', note: 'ملاحظة', save: 'حفظ',
      write: 'اكتبها الآن ورتبها بعدين', saved: 'انحفظت في {p}', inbox: 'الوارد', openInbox: 'الوارد', due: 'الموعد والتكرار', date: 'التاريخ', time: 'الوقت', rep: 'التكرار', r_: 'بلا تكرار', r_day: 'كل يوم', r_week: 'كل أسبوع', r_month: 'كل شهر', r_year: 'كل سنة', clear: 'إزالة الموعد', setDate: 'حدد موعدًا',
      noTime: 'بلا وقت محدد، يأتي التذكير الساعة 9:00 صباحًا.', tomorrow: 'بكرة', yesterday: 'أمس', nextOn: 'تم. الموعد القادم: {d}', done: 'تم', undo: 'تراجع', noDone: 'افتح الصفحة لتحديث هذا الصف.', more: '{n} أخرى في صفحاتها', finish: 'إنجاز {x}',
      rem: 'التذكيرات', remOn: 'تشغيل', remOff: 'إيقاف', remTest: 'إرسال تجربة', remSent: 'انرسلت التجربة.', remFail: 'ما انرسلت التجربة. حاول مرة ثانية.',
      st_off: 'يوصلك تنبيه وقت المهمة.', st_push: 'شغالة. يوصلك التنبيه على هذا الجهاز حتى والموقع مقفل.', st_local: 'شغالة، لكن فقط وnooner مفتوح. سجّل دخولك ليوصلك التنبيه وهو مقفل.', st_denied: 'محظورة في المتصفح. اسمح بالإشعارات لهذا الموقع ثم حاول مرة ثانية.', st_install: 'على الآيفون أضف nooner إلى الشاشة الرئيسية أولًا، ثم افتحه منها.', st_none: 'هذا المتصفح لا يدعم الإشعارات.',
      lina: 'تحويل إلى مهام مع LINA', linaAsk: 'حوّلي الصفحة المفتوحة إلى مهام واضحة، وأضيفيها في آخر نفس الصفحة تحت عنوان "المهام"، كل مهمة في سطر يبدأ بـ - [ ]. أضيفي @due بالتاريخ والوقت والتكرار فقط لما ذُكر له ذلك في النص. لا تغيّري بقية الصفحة.'
    }
  };
  function lang() { return window.I18n.lang(); }
  function t(k, v) { return T[lang()][k].replace(/\{(\w+)\}/g, function (m, n) { return v && n in v ? v[n] : m; }); }
  function today() { return C.dayTitle(); }

  /* ---------- عرض الموعد ---------- */

  function dayName(due) {
    var now = today();
    if (due === now) return t('today');
    if (due === P.plus(now, 1)) return t('tomorrow');
    if (due === P.plus(now, -1)) return t('yesterday');
    var d = P.date(due), o = { weekday: 'short', day: 'numeric', month: 'short' };
    if (d.getFullYear() !== new Date().getFullYear()) o.year = 'numeric';
    return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en', o).format(d);
  }
  function clock(time) { var p = time.split(':'), d = new Date(2000, 0, 1, +p[0], +p[1]); return new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-u-nu-latn' : 'en', { hour: 'numeric', minute: '2-digit' }).format(d); }
  function dueLabel(x, hideDay) { return [hideDay ? '' : dayName(x.due), x.time ? clock(x.time) : '', x.rep ? t('r_' + x.rep) : ''].filter(Boolean).join(lang() === 'ar' ? '، ' : ', '); }

  function chip(b, onChange) {
    var late = b.due && b.due < today() && !b.checked;
    return el('button', { class: 'due' + (b.due ? '' : ' none') + (late ? ' late' : ''), contenteditable: 'false', icon: b.rep ? 'repeat' : 'calendar', size: 14, 'aria-label': b.due ? t('due') + ': ' + dueLabel(b) : t('setDate'), onclick: function (e) { e.stopPropagation(); edit(b, onChange); } },
      b.due ? [el('span', { text: dueLabel(b) })] : []);
  }

  function edit(b, onChange) {
    var date = el('input', { type: 'date', 'aria-label': t('date') }), time = el('input', { type: 'time', 'aria-label': t('time') });
    var rep = el('select', { 'aria-label': t('rep') }, [''].concat(P.REPEATS).map(function (r) { return el('option', { value: r, text: t('r_' + r) }); }));
    date.value = b.due || today(); time.value = b.time || ''; rep.value = b.rep || '';
    var quick = [[t('today'), 0], [t('tomorrow'), 1], [dayName(P.plus(today(), 7)), 7]].map(function (q) { return B.btn(q[0], '', function () { date.value = P.plus(today(), q[1]); }); });
    var row = function (label, node) { return el('label', { class: 'due-row' }, [el('span', { text: label }), node]); };
    var set = function (v) { modal.close(); P.setDue(b, v); onChange(); };
    var actions = [el('button', { class: 'btn primary', text: t('save'), onclick: function () { if (C.isDay(date.value)) set({ due: date.value, time: time.value.slice(0, 5), rep: rep.value }); else date.focus(); } })];
    if (b.due) actions.push(el('button', { class: 'btn', text: t('clear'), onclick: function () { set({}); } }));
    var modal = B.modal(t('due'), [el('div', { class: 'due-quick' }, quick), row(t('date'), date), row(t('time'), time), row(t('rep'), rep), el('p', { class: 'muted', text: t('noTime') })], actions);
  }

  /* ---------- الوارد والالتقاط السريع ---------- */

  function inbox() {
    var s = N.state(), id = s.order.filter(function (x) { return s.pages[x].inbox && !s.pages[x].lock && C.isLive(s, x); })[0];
    if (id) return s.pages[id];
    var p = C.createPage(s, null, { title: t('inbox'), icon: 'inbox' });
    p.inbox = true;
    return p;
  }

  function store(blocks) {
    var p = inbox(), last = p.blocks[p.blocks.length - 1];
    if (last && last.type === 'text' && !C.textOf(last.html).trim()) p.blocks.pop();
    p.blocks = p.blocks.concat(blocks);
    p.updatedAt = Date.now();
    N.saveNow(); N.render();
    N.toast(t('saved', { p: N.titleOf(p) }));
  }

  function taskFrom(text) {
    var x = P.parse(text, new Date());
    return C.newBlock('todo', { html: C.inlineMarkdown(x.text), due: x.due, time: x.time, rep: x.rep });
  }
  /* يعرض الموعد المفهوم قبل الحفظ، حتى لا يفاجأ أحد بموعد لم يقصده. */
  function preview(input, out, isTask) {
    var show = function () {
      var x = isTask() ? P.parse(input.value.split('\n')[0], new Date()) : {};
      out.textContent = '';
      if (x.due) { out.appendChild(window.Icons.icon(x.rep ? 'repeat' : 'calendar', 14)); out.appendChild(el('span', { text: dueLabel(x) })); }
    };
    input.addEventListener('input', show);
    return show;
  }

  function capture(text) {
    if (document.querySelector('.wk-modal')) return;
    var kind = 'todo', area = el('textarea', { class: 'cap-text', rows: '4', dir: 'auto', placeholder: t('write'), 'aria-label': t('capture') }), hint = el('div', { class: 'due-hint', role: 'status' });
    area.value = text || '';
    var show = preview(area, hint, function () { return kind === 'todo'; });
    var pick = [['todo', 'task'], ['text', 'note']].map(function (k) { return el('button', { class: k[0] === kind ? 'on' : '', 'aria-pressed': String(k[0] === kind), text: t(k[1]), onclick: function () { kind = k[0]; pick.forEach(function (b, i) { var on = (i ? 'text' : 'todo') === kind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); show(); area.focus(); } }); });
    var save = function () {
      var lines = area.value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) { area.focus(); return; }
      modal.close();
      store(kind === 'todo' ? lines.map(taskFrom) : lines.map(function (l) { return C.newBlock('text', { html: C.inlineMarkdown(l) }); }));
    };
    area.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); save(); } });
    var modal = B.modal(t('capture'), [el('div', { class: 'set-pick' }, pick), area, hint], [el('button', { class: 'btn primary', text: t('save'), onclick: save })]);
    show(); area.focus();
  }

  /* ---------- صفحة يومي ---------- */

  var view = el('section', { id: 'day', hidden: '', 'aria-label': t('day') }), showNone = false;
  document.getElementById('main').appendChild(view);
  function isOpen() { return !view.hidden; }
  function close() { if (view.hidden) return; view.hidden = true; document.body.classList.remove('day-on'); document.getElementById('dayBtn').classList.remove('on'); }
  function open() {
    N.closeMenu();
    if (document.activeElement && document.activeElement.closest('#page')) document.activeElement.blur();
    view.hidden = false;
    document.body.classList.add('day-on');
    document.body.classList.remove('side-open');
    document.getElementById('dayBtn').classList.add('on');
    draw();
    view.scrollTop = 0;
  }

  function finish(x) {
    var before = JSON.stringify(x.page), id = x.page.id;
    N.forget(id);
    if (x.row) { if (!P.finishRow(x.block.data, x.row)) { N.toast(t('noDone')); N.openPage(id); return; } }
    else var next = P.complete(x.block, today());
    x.page.updatedAt = Date.now();
    N.save(); N.render();
    N.toast(next ? t('nextOn', { d: dayName(next) }) : t('done'), t('undo'), function () {
      var s = N.state();
      if (!s.pages[id]) return;
      s.pages[id] = JSON.parse(before); s.pages[id].updatedAt = Date.now();
      N.forget(id); N.save(); N.render();
    });
  }

  function item(x, hideDay) {
    var check = el('input', { type: 'checkbox', 'aria-label': t('finish', { x: x.text }) });
    check.addEventListener('change', function () { check.disabled = true; finish(x); });
    var line = el('div', { class: 'day-item' }, [check, el('button', { class: 'day-text', dir: 'auto', text: x.text, onclick: function () { N.openPage(x.page.id); } })]);
    var label = x.due ? dueLabel(x, hideDay && !x.rep ? true : hideDay) : '';
    if (!x.row) {
      var c = chip(x.block, function () { x.page.updatedAt = Date.now(); N.save(); N.render(); });
      if (x.due && hideDay) { c.querySelector('span').textContent = label; if (!label) c.classList.add('none'); }
      line.appendChild(c);
    } else if (label) line.appendChild(el('span', { class: 'due' + (x.due < today() ? ' late' : ''), text: label }));
    line.appendChild(el('button', { class: 'day-page', dir: 'auto', text: N.titleOf(x.page), onclick: function () { N.openPage(x.page.id); } }));
    return line;
  }

  function draw() {
    var g = P.agenda(N.state(), today()), typed = view.querySelector('.day-add input'), keep = typed ? typed.value : '', focus = typed && typed === document.activeElement;
    view.textContent = '';
    view.setAttribute('aria-label', t('day'));
    var col = el('div', { class: 'day-col' });
    col.appendChild(el('div', { class: 'day-head' }, [
      el('div', {}, [el('h1', { text: t('day') }), el('p', { class: 'muted', text: new Intl.DateTimeFormat(lang() === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date()) })]),
      el('button', { class: 'btn', icon: 'inbox', size: 16, onclick: function () { var p = inbox(); N.openPage(p.id); } }, [el('span', { text: t('openInbox') })])
    ]));
    var input = el('input', { type: 'text', dir: 'auto', placeholder: t('add'), 'aria-label': t('task') }), hint = el('div', { class: 'due-hint', role: 'status' }), show = preview(input, hint, function () { return true; });
    var form = el('form', { class: 'day-add', onsubmit: function (e) { e.preventDefault(); var v = input.value.trim(); if (!v) return; input.value = ''; store([taskFrom(v)]); view.querySelector('.day-add input').focus(); } }, [input, el('button', { class: 'btn primary', type: 'submit', text: t('addBtn') })]);
    input.value = keep;
    col.appendChild(form); col.appendChild(hint); show();
    var part = function (key, list, hideDay) {
      if (!list.length) return;
      col.appendChild(el('h2', { class: key === 'late' ? 'late' : '', text: t(key) + ' (' + list.length + ')' }));
      list.slice(0, 100).forEach(function (x) { col.appendChild(item(x, hideDay)); });
      if (list.length > 100) col.appendChild(el('p', { class: 'muted', text: t('more', { n: list.length - 100 }) }));
    };
    part('late', g.late);
    if (g.today.length) part('today', g.today, true); else col.appendChild(el('p', { class: 'day-empty muted', text: t('empty') }));
    part('soon', g.soon);
    if (g.none.length) {
      col.appendChild(el('button', { class: 'day-more', 'aria-expanded': String(showNone), icon: showNone ? 'chevron-down' : (lang() === 'ar' ? 'chevron-left' : 'chevron-right'), size: 16, onclick: function () { showNone = !showNone; draw(); } }, [el('span', { text: t('none') + ' (' + g.none.length + ')' })]));
      if (showNone) { g.none.slice(0, 100).forEach(function (x) { col.appendChild(item(x)); }); if (g.none.length > 100) col.appendChild(el('p', { class: 'muted', text: t('more', { n: g.none.length - 100 }) })); }
    }
    if (R.status() === 'off') col.appendChild(reminders(draw));
    view.appendChild(col);
    if (focus) input.focus();
  }

  /* ---------- التذكيرات ---------- */

  function reminders(redraw) {
    var st = R.status(), on = st === 'push' || st === 'local', box = el('div', { class: 'rem' });
    box.appendChild(el('div', { class: 'rem-text' }, [el('strong', { text: t('rem') }), el('p', { class: 'muted', text: t('st_' + st) })]));
    var act = function (label, primary, run) { return el('button', { class: 'btn' + (primary ? ' primary' : ''), text: label, onclick: function () { var b = this; b.disabled = true; Promise.resolve(run()).catch(function () {}).then(function () { redraw(); }); } }); };
    if (st === 'off') box.appendChild(act(t('remOn'), true, function () { return R.enable().then(function (s) { if (s !== 'off') N.toast(t('st_' + s)); }); }));
    if (on) { box.appendChild(act(t('remTest'), false, function () { return R.test(t('rem')).then(function (ok) { N.toast(t(ok ? 'remSent' : 'remFail')); }); })); box.appendChild(act(t('remOff'), false, R.disable)); }
    return box;
  }

  /* ---------- الربط ---------- */

  document.getElementById('dayBtn').addEventListener('click', open);
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyJ' && !document.querySelector('.rd.over, .sl') && !document.querySelector('dialog[open]')) { e.preventDefault(); capture(); }
  });

  window.NoonerDay = {
    chip: chip, edit: edit, open: open, close: close, capture: capture, reminders: reminders,
    refresh: function () { if (isOpen()) draw(); },
    complete: function (b) { var next = P.complete(b, today()); if (next) N.toast(t('nextOn', { d: dayName(next) })); },
    menu: function (page) { return page.board || page.book || page.lock || !window.NoonerLina ? [] : [{ label: t('lina'), icon: 'list-checks', run: function () { window.NoonerLina.ask(t('linaAsk')); } }]; },
    commands: function () { return [{ label: t('day'), icon: 'sun', run: open }, { label: t('capture'), icon: 'inbox', run: function () { capture(); } }]; },
    label: t
  };

  /* فتح من اختصار التطبيق أو من زر المشاركة في الجوال. */
  var q = new URLSearchParams(location.search);
  if (q.has('capture') || q.has('text') || q.has('title') || q.has('url')) {
    var shared = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).filter(function (x, i, all) { return all.indexOf(x) === i; }).join(' ').slice(0, 5000);
    window.history.replaceState(null, '', location.pathname);
    capture(shared);
  } else if (q.has('day')) { window.history.replaceState(null, '', location.pathname); open(); }
  N.render();
})();
