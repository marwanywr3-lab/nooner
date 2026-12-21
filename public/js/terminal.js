/* وضع التيرمنال: يحوّل الواجهة كلها إلى شكل تيرمنال ماك، ومعه سطر أوامر للتنقل بين الصفحات. */
(function () {
  'use strict';
  var KEY = 'nooner.term';
  var C = window.Core, N = window.Nooner;
  var t = function (k, v) { return window.I18n.t(k, v); };
  var body = document.body;
  var pane, out, input, bar, history = [], hpos = 0;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function build() {
    if (pane) return;
    bar = el('div', 'term-bar');
    var dots = el('span', 'term-dots');
    ['close', 'min', 'max'].forEach(function (c) { dots.appendChild(el('i', 'term-dot ' + c)); });
    dots.firstChild.addEventListener('click', function () { setMode(false); });
    bar.appendChild(dots);
    bar.appendChild(el('span', 'term-title', 'nooner — zsh — 80×24'));
    pane = el('section', 'term-pane');
    pane.setAttribute('aria-label', 'Terminal');
    out = el('div', 'term-out');
    out.setAttribute('role', 'log');
    var row = el('div', 'term-row');
    row.appendChild(el('span', 'term-prompt', 'nooner ~ %'));
    input = el('input', 'term-in');
    input.type = 'text'; input.spellcheck = false; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Command'); input.dir = 'ltr';
    row.appendChild(input);
    pane.appendChild(out); pane.appendChild(row);
    pane.addEventListener('click', function (e) { if (!window.getSelection().toString() && e.target !== input) input.focus(); });
    input.addEventListener('keydown', onKey);
    document.getElementById('main').prepend(bar);
    document.getElementById('main').appendChild(pane);
    print(t('term_welcome'), 'dim');
  }

  function print(text, cls) {
    String(text).split('\n').forEach(function (line) { out.appendChild(el('div', 'term-line' + (cls ? ' ' + cls : ''), line || ' ')); });
    while (out.childNodes.length > 400) out.removeChild(out.firstChild);
    out.scrollTop = out.scrollHeight;
  }

  function livePages() {
    var s = N.state();
    return s.order.map(function (id) { return s.pages[id]; }).filter(function (p) { return p && !p.trashedAt; });
  }

  /* يقبل رقمًا من ls أو جزءًا من العنوان. */
  function find(q) {
    var list = livePages();
    if (/^\d+$/.test(q)) return list[parseInt(q, 10) - 1] || null;
    var low = q.toLowerCase();
    return list.filter(function (p) { return (p.title || '').toLowerCase().indexOf(low) !== -1; })[0] || null;
  }

  var TPL = { dev: 't_dev', sprint: 't_sprint', api: 't_api', bug: 't_bug', release: 't_release' };

  var COMMANDS = {
    help: function () { print(t('term_help')); },
    clear: function () { out.textContent = ''; },
    ls: function () {
      var list = livePages();
      if (!list.length) return print(t('term_empty'), 'dim');
      list.forEach(function (p, i) { print(String(i + 1).padStart(3, ' ') + '  ' + (p.board ? '[board] ' : '') + (p.title || t('untitled'))); });
    },
    open: function (a) {
      var p = a && find(a);
      if (!p) return print(t('term_none', { q: a || '' }), 'err');
      N.openPage(p.id); print(t('term_opened', { t: p.title || t('untitled') }), 'ok');
    },
    new: function (a) {
      var p = N.addPage({ title: a || '' });
      print(t('term_created', { t: (p && p.title) || t('untitled') }), 'ok');
    },
    board: function () { N.newBoard(); print(t('term_created', { t: t('t_board') }), 'ok'); },
    find: function (a) {
      if (!a) return;
      var hits = C.search(N.state(), a);
      if (!hits.length) return print(t('term_none', { q: a }), 'err');
      hits.slice(0, 15).forEach(function (h) { print('  ' + (h.page.title || t('untitled'))); });
    },
    rm: function (a) {
      var p = a && find(a);
      if (!p) return print(t('term_none', { q: a || '' }), 'err');
      N.trash(p.id); print(t('term_trashed', { t: p.title || t('untitled') }), 'ok');
    },
    theme: function () { N.toggleTheme(); },
    exit: function () { setMode(false); }
  };
  COMMANDS.cd = COMMANDS.open; COMMANDS.mkdir = COMMANDS.new; COMMANDS.search = COMMANDS.find; COMMANDS.grep = COMMANDS.find; COMMANDS.cls = COMMANDS.clear;

  function run(line) {
    print('nooner ~ % ' + line, 'cmd');
    var m = line.trim().match(/^(\S+)\s*(.*)$/);
    if (!m) return;
    var name = m[1].toLowerCase(), arg = m[2].trim();
    if (TPL[name]) { N.template(TPL[name]); print(t('term_created', { t: t(TPL[name]) }), 'ok'); return; }
    if (COMMANDS[name]) return COMMANDS[name](arg);
    print(t('term_unknown', { c: name }), 'err');
  }

  function onKey(e) {
    if (e.key === 'Enter') {
      var v = input.value; input.value = '';
      if (v.trim()) { history.push(v); hpos = history.length; run(v); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault(); if (hpos > 0) input.value = history[--hpos];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault(); hpos = Math.min(history.length, hpos + 1); input.value = history[hpos] || '';
    } else if (e.key === 'Escape') {
      input.blur();
    }
  }

  function setMode(on) {
    on = !!on;
    if (on) build();
    body.classList.toggle('term', on);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
    label();
    if (on) setTimeout(function () { input.focus(); }, 50);
  }

  function label() {
    var b = document.getElementById('termBtnLabel');
    if (b) b.textContent = t(body.classList.contains('term') ? 'term_normal' : 'term_mode');
  }

  document.getElementById('termBtn').addEventListener('click', function () { setMode(!body.classList.contains('term')); });
  /* Ctrl+` يبدّل الوضع كما في المحررات. */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === '`') { e.preventDefault(); setMode(!body.classList.contains('term')); }
  });
  document.addEventListener('nooner:lang', label);
  var obs = new MutationObserver(label);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  if (saved === '1') setMode(true);
})();
