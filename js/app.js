/* واجهة nooner: التبويبات والصفحات والمحرر. */
(function () {
  'use strict';

  var C = window.Core;
  var KEY = 'nooner.v1';
  var t = window.I18n.t;
  var $ = function (s) { return document.querySelector(s); };
  var blocksEl = $('#blocks');
  var menuEl = $('#menu');
  var dialog = $('#dialog');

  var histories = {};
  var expanded = {};
  var saveTimer = null;
  var typingTimer = null;
  var menu = null;       // { items, index, onClose }
  var slash = null;      // { blockId, start }
  var drag = null;       // { id, x, y, moved, target }
  var justDragged = false;
  var nav = { back: [], forward: [] };
  var saveFailed = false;

  /* ---------- تنقية النص المنسّق: قائمة سماح صارمة ---------- */

  var KEEP = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's', CODE: 'code', A: 'a', BR: 'br' };
  var DROP = ['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'NOSCRIPT', 'SVG', 'MATH'];

  function sanitize(html, type) {
    var source = new DOMParser().parseFromString('<body>' + html, 'text/html').body;
    if (type === 'code') return C.escapeHtml(C.textOf(html));
    var out = document.createElement('div');
    (function walk(from, to) {
      Array.prototype.forEach.call(from.childNodes, function (node) {
        if (node.nodeType === 3) { to.appendChild(document.createTextNode(node.nodeValue)); return; }
        if (node.nodeType !== 1) return;
        var name = node.nodeName.toUpperCase();
        if (DROP.indexOf(name) >= 0) return;
        if ((name === 'DIV' || name === 'P') && to.childNodes.length) to.appendChild(document.createElement('br'));
        var tag = KEEP[name];
        if (tag === 'a' && !/^(https?:|mailto:)/i.test(node.getAttribute('href') || '')) tag = null;
        if (!tag) { walk(node, to); return; }
        var el = document.createElement(tag);
        if (tag === 'a') {
          el.setAttribute('href', node.getAttribute('href'));
          el.setAttribute('target', '_blank');
          el.setAttribute('rel', 'noopener noreferrer');
        }
        to.appendChild(el);
        if (tag !== 'br') walk(node, el);
      });
    })(source, out);
    return out.innerHTML.replace(/^<br>$/, '');
  }

  /* ---------- الحالة والحفظ ---------- */

  function load() {
    try {
      var raw = localStorage.getItem(KEY) || localStorage.getItem('daftar.v1');
      return C.normalize(raw ? JSON.parse(raw) : null, sanitize);
    } catch (e) { return C.defaultState(); }
  }

  var state = load();
  /* اللغة المختارة في الصفحة الرئيسية، لمن يدخل على هذا الجهاز أول مرة. */
  try { if (!localStorage.getItem(KEY) && localStorage.getItem('nooner.lang') === 'ar') state.lang = 'ar'; } catch (e) { /* التخزين ممنوع */ }
  window.I18n.apply(state.lang);

  function seedBlocks() { return C.markdownToBlocks(t('seed')); }

  function seed() {
    var page = C.createPage(state, null, { title: t('seedTitle'), icon: 'file-text', blocks: seedBlocks() });
    state.currentId = page.id;
  }

  function current() { return state.pages[state.currentId]; }

  function ensureCurrent() {
    if (state.currentId && C.isLive(state, state.currentId)) return;
    var first = state.order.filter(function (id) { return C.isLive(state, id); })[0];
    if (first) state.currentId = first;
    else if (!state.order.length) seed();
    else state.currentId = C.createPage(state, null, {}).id;
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      if (window.NoonerSafe) window.NoonerSafe.reseal();
      localStorage.setItem(KEY, JSON.stringify(C.sealed(state)));
      $('#saveState').textContent = t('saved');
      saveFailed = false;
      if (window.NoonerSync) window.NoonerSync.changed();
      if (window.NoonerRemind) window.NoonerRemind.changed();
    } catch (e) {
      $('#saveState').textContent = t('notSaved');
      if (!saveFailed) toast(t('saveFailed'));
      saveFailed = true;
    }
  }

  function save() {
    $('#saveState').textContent = '…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 300);
  }

  function touch() {
    current().updatedAt = Date.now();
    if (window.NoonerSafe) window.NoonerSafe.edited(current());
    save();
  }

  var toastTimer;
  function toast(message, action, run) {
    var t = $('#toast');
    t.textContent = message;
    if (action) t.appendChild(el('button', { text: action, onclick: function () { t.classList.remove('show'); run(); } }));
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, action ? 8000 : 3500);
  }

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k === 'class') node.className = props[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), props[k]);
      else if (k !== 'icon' && k !== 'size') node.setAttribute(k, props[k]);
    });
    if (tag === 'button' && !node.hasAttribute('type')) node.type = 'button';
    if (props && props.icon) node.insertBefore(window.Icons.icon(props.icon, props.size), node.firstChild);
    (kids || []).forEach(function (kid) { node.appendChild(kid); });
    return node;
  }

  function titleOf(page) { return page.title || t('untitled'); }

  /* الصفحة بلا أيقونة مختارة تأخذ «ورقة مكتوبة» إذا كان فيها نص. */
  function iconOf(page) {
    if (page.icon !== 'file') return page.icon;
    return page.blocks.some(function (b) { return b.html; }) ? 'file-text' : 'file';
  }

  function label(page) { return el('span', { class: 'label', dir: 'auto', text: titleOf(page) }); }

  /* ---------- التراجع ---------- */

  function history() {
    var id = state.currentId;
    return histories[id] || (histories[id] = C.createHistory(100));
  }

  function snapshot() { return JSON.stringify(current().blocks); }

  function remember() { history().push(snapshot()); }

  function step(direction) {
    var next = history()[direction](snapshot());
    if (next === null) return;
    current().blocks = JSON.parse(next);
    touch();
    renderBlocks();
  }

  /* ---------- المؤشر ---------- */

  function contentOf(id) { return blocksEl.querySelector('[data-id="' + id + '"] .content'); }

  function textBeforeCaret(node) {
    var sel = getSelection();
    if (!sel.rangeCount || !node.contains(sel.anchorNode)) return '';
    var range = document.createRange();
    range.selectNodeContents(node);
    range.setEnd(sel.anchorNode, sel.anchorOffset);
    return range.toString();
  }

  function setCaret(node, offset) {
    if (!node) return;
    node.focus();
    var range = document.createRange();
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    var left = offset === 'end' ? Infinity : offset;
    var text, last = null;
    while ((text = walker.nextNode())) {
      last = text;
      if (left <= text.length) break;
      left -= text.length;
    }
    if (text) range.setStart(text, left);
    else if (last && offset !== 0) range.setStart(last, last.length);
    else range.selectNodeContents(node);
    range.collapse(!(offset === 'end' && !last));
    var sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function focusBlock(id, offset) { setCaret(contentOf(id), offset === undefined ? 'end' : offset); }

  /* يقص الجزء الواقع بعد المؤشر ويعيده HTML منقّى. */
  function cutAfterCaret(node) {
    var sel = getSelection();
    var range = sel.getRangeAt(0);
    range.deleteContents();
    var tail = document.createRange();
    tail.selectNodeContents(node);
    tail.setStart(range.endContainer, range.endOffset);
    var box = document.createElement('div');
    box.appendChild(tail.extractContents());
    return sanitize(box.innerHTML);
  }

  /* ---------- رسم الصفحة ---------- */

  /* ما تحتاجه كتل العمل (جدول، قاعدة بيانات، صورة...) من المحرر. */
  var blockApi = { touch: function () { touch(); }, remember: function () { remember(); }, toast: function (m) { toast(m); } };

    function renderBlocks(focusId, offset) {
    var page = current();
    var blocks = page.blocks;
    blocksEl.textContent = '';
    C.visibleBlocks(blocks).forEach(function (b) {
      var index = blocks.indexOf(b);
      var row = el('div', { class: 'block' + (b.color ? ' c-' + b.color : '') + (b.checked ? ' checked' : ''), 'data-id': b.id, 'data-type': b.type });
      row.style.marginInlineStart = (b.indent * 26) + 'px';
      var plus = el('button', { class: 'plus', 'aria-label': t('addBlock'), icon: 'plus', onclick: function () { addBelow(b.id); } });
      var grip = el('button', { class: 'grip', 'aria-label': t('blockOptions'), icon: 'grip-vertical', onclick: function () { if (!justDragged) blockMenu(b.id, grip); } });
      grip.addEventListener('pointerdown', function (e) { startDrag(e, b.id, grip); });
      row.appendChild(el('div', { class: 'handles', contenteditable: 'false' }, [plus, grip]));

      if (b.type === 'bullet') row.appendChild(el('span', { class: 'marker', text: '•' }));
      if (b.type === 'number') row.appendChild(el('span', { class: 'marker', text: C.listNumber(blocks, index) + '.' }));
      if (b.type === 'callout') row.appendChild(el('span', { class: 'marker', icon: 'lightbulb' }));
      if (b.type === 'toggle') row.appendChild(el('button', { class: 'marker', 'aria-expanded': String(b.open), 'aria-label': t('foldUnfold'), icon: b.open ? 'chevron-down' : closedArrow(), onclick: function () { b.open = !b.open; touch(); renderBlocks(); } }));
      if (b.type === 'todo') {
        var check = el('input', { type: 'checkbox', 'aria-label': t('completeTask') });
        check.checked = b.checked;
        check.addEventListener('change', function () { remember(); if (check.checked && b.rep && window.NoonerDay) window.NoonerDay.complete(b); else b.checked = check.checked; touch(); renderBlocks(); });
        row.appendChild(check);
      }

      if (b.type === 'divider') {
        row.appendChild(el('hr'));
      } else if (b.data && window.NoonerBlocks) {
        row.appendChild(window.NoonerBlocks.render(b, blockApi));
      } else if (b.type === 'page') {
        var target = state.pages[b.pageId];
        var live = target && C.isLive(state, b.pageId);
        row.appendChild(el('button', { class: 'page-link', icon: live ? iconOf(target) : 'trash-2', onclick: function () { if (live) openPage(b.pageId); } }, [live ? label(target) : el('span', { text: t('deletedPage') })]));
      } else {
        var content = el('div', { class: 'content', contenteditable: b.type === 'code' ? 'plaintext-only' : 'true', dir: b.type === 'code' ? 'ltr' : 'auto', role: 'textbox', 'aria-multiline': 'true', 'data-placeholder': t('ph_' + b.type) });
        content.innerHTML = sanitize(b.html, b.type);
        row.appendChild(content);
        if (b.type === 'todo' && window.NoonerDay) row.appendChild(window.NoonerDay.chip(b, function () { touch(); renderBlocks(); }));
      }
      blocksEl.appendChild(row);
    });
    updateCounts();
    if (focusId) focusBlock(focusId, offset);
  }

  function updateCounts() {
    var s = C.stats(current().blocks);
    $('#counts').textContent = s.words + ' ' + t('words') + ' · ' + s.chars + ' ' + t('chars');
  }

  function renderHeader() {
    var page = current();
    if (document.activeElement !== $('#title')) $('#title').textContent = page.title;
    var big = $('#pageIcon');
    big.textContent = '';
    big.classList.toggle('empty', page.icon === 'file');
    if (page.icon === 'file') {
      big.appendChild(window.Icons.icon('plus', 14));
      big.appendChild(el('span', { text: t('addIcon') }));
    } else big.appendChild(window.Icons.icon(page.icon, 64));
    document.title = titleOf(page) + ' · nooner';
    var crumbs = $('#crumbs');
    crumbs.textContent = '';
    C.breadcrumbs(state, page.id).forEach(function (p, i) {
      if (i) crumbs.appendChild(el('span', { class: 'sep', text: '/' }));
      crumbs.appendChild(el('button', { onclick: function () { openPage(p.id); } }, [label(p)]));
    });
    $('#favBtn').classList.toggle('on', page.favorite);
    $('#favBtn').setAttribute('aria-pressed', String(page.favorite));
    $('#favBtn').setAttribute('aria-label', page.favorite ? t('favRemove') : t('favAdd'));
  }

  function renderTabs() {
    var box = $('#tabs');
    box.textContent = '';
    state.tabs.forEach(function (id) {
      var p = state.pages[id];
      var active = id === state.currentId;
      var tab = el('div', { class: 'tab' + (active ? ' active' : '') }, [
        el('button', { class: 'tab-name', role: 'tab', 'aria-selected': String(active), icon: iconOf(p), size: 16, onclick: function () { openPage(id); } }, [label(p)]),
        el('button', { class: 'tab-close', 'aria-label': t('closeTab') + ' ' + titleOf(p), icon: 'x', size: 14, onclick: function () { closeTab(id); } })
      ]);
      tab.addEventListener('mousedown', function (e) { if (e.button === 1) { e.preventDefault(); closeTab(id); } });
      box.appendChild(tab);
      if (active) box.scrollLeft += tab.getBoundingClientRect().left < box.getBoundingClientRect().left || tab.getBoundingClientRect().right > box.getBoundingClientRect().right
        ? tab.getBoundingClientRect().left - box.getBoundingClientRect().left : 0;
    });
    $('#backBtn').disabled = !nav.back.some(function (id) { return C.isLive(state, id); });
    $('#forwardBtn').disabled = !nav.forward.some(function (id) { return C.isLive(state, id); });
  }

  function pageRow(page, depth, withKids) {
    var kids = C.children(state, page.id);
    var open = !!expanded[page.id];
    var row = el('div', { class: 'row' + (page.id === state.currentId ? ' current' : '') + (withKids && kids.length ? ' parent' : '') });
    row.style.paddingInlineStart = (depth * 14) + 'px';
    var lead = el('button', { class: 'lead', 'aria-label': t('showSubpages'), onclick: function () {
      if (!withKids || !kids.length) { openPage(page.id); return; }
      expanded[page.id] = !open; renderTree();
    } }, [window.Icons.icon(iconOf(page)), window.Icons.icon(open ? 'chevron-down' : closedArrow(), 16)]);
    row.appendChild(lead);
    var name = el('button', { class: 'name', onclick: function (e) { openPage(page.id, e.ctrlKey || e.metaKey); } }, [label(page)]);
    name.addEventListener('mousedown', function (e) { if (e.button === 1) { e.preventDefault(); openPage(page.id, true); } });
    row.appendChild(name);
    if (withKids) row.appendChild(el('button', { class: 'add', 'aria-label': t('subpageIn') + ' ' + titleOf(page), icon: 'plus', size: 16, onclick: function () { newPage(page.id); } }));
    var out = [row];
    if (withKids && open) kids.forEach(function (kid) { out = out.concat(pageRow(kid, depth + 1, true)); });
    return out;
  }

  function renderStart() {
    var box = $('#startCard');
    box.textContent = '';
    var steps = [
      ['startPage', state.order.length > 1],
      ['startFav', state.order.some(function (id) { return state.pages[id].favorite; })],
      ['startBackup', !!state.flags.backedUp]
    ];
    var done = steps.filter(function (x) { return x[1]; }).length;
    box.hidden = !!state.flags.hideStart;
    box.appendChild(el('div', { class: 'card-head' }, [
      el('strong', { text: t('startTitle') }),
      el('button', { 'aria-label': t('close'), icon: 'x', size: 14, onclick: function () { state.flags.hideStart = true; save(); renderStart(); } })
    ]));
    var bar = el('div', { class: 'bar' }, [el('i')]);
    bar.firstChild.style.width = Math.round(done / steps.length * 100) + '%';
    box.appendChild(bar);
    steps.forEach(function (x) {
      box.appendChild(el('div', { class: 'step' + (x[1] ? ' done' : ''), icon: x[1] ? 'circle-check' : 'circle', size: 16 }, [el('span', { text: t(x[0]) })]));
    });
  }

  function renderTree() {
    var tree = $('#tree');
    tree.textContent = '';
    C.children(state, null).forEach(function (p) { pageRow(p, 0, true).forEach(function (n) { tree.appendChild(n); }); });
    var favs = $('#favorites');
    favs.textContent = '';
    var list = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return p.favorite && C.isLive(state, p.id); });
    if (list.length) favs.appendChild(el('h2', { text: t('favorites') }));
    list.forEach(function (p) { favs.appendChild(pageRow(p, 0, false)[0]); });
    renderStart();
    renderTabs();
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    $('#themeColor').setAttribute('content', state.theme === 'dark' ? '#191919' : '#ffffff');
  }

  /* يبقي التبويبات على صفحات حية، وفيها الصفحة الحالية. */
  function syncTabs(previous, newTab) {
    var id = state.currentId;
    var tabs = state.tabs.filter(function (x) { return C.isLive(state, x); });
    if (tabs.indexOf(id) < 0) {
      var at = tabs.indexOf(previous);
      if (at >= 0 && !newTab) tabs[at] = id;
      else tabs.splice(at >= 0 ? at + 1 : tabs.length, 0, id);
    }
    state.tabs = tabs;
  }

  function render() {
    ensureCurrent();
    syncTabs();
    applyTheme();
    C.breadcrumbs(state, state.currentId).slice(0, -1).forEach(function (p) { expanded[p.id] = true; });
    renderHeader();
    renderTree();
    var isBoard = !!current().board && !!window.NoonerBoard, isBook = !!current().book && !!window.NoonerBook;
    $('#page').hidden = isBoard || isBook;
    if (window.NoonerBook && !isBook) window.NoonerBook.hide();
    if (isBoard) { window.NoonerBoard.show(current()); }
    else if (isBook) { if (window.NoonerBoard) window.NoonerBoard.hide(); window.NoonerBook.show(current()); }
    else {
      if (window.NoonerBoard) window.NoonerBoard.hide();
      renderBlocks();
    }
    if (window.NoonerSafe) window.NoonerSafe.gate(current());
    if (window.NoonerTemp) window.NoonerTemp.show(current());
    if (window.NoonerDraw) window.NoonerDraw.refresh();
    if (window.NoonerKnow) window.NoonerKnow.afterRender(current());
    if (window.NoonerDay) window.NoonerDay.refresh();
  }

  function show(id, newTab) {
    var previous = state.currentId;
    closeMenu();
    if (window.NoonerDay) window.NoonerDay.close();
    state.currentId = id;
    syncTabs(previous, newTab);
    document.body.classList.remove('side-open');
    if (document.activeElement === $('#title')) document.activeElement.blur();
    save();
    render();
    $('#page').scrollTop = 0;
  }

  function openPage(id, newTab) {
    if (id !== state.currentId) { nav.back.push(state.currentId); nav.forward = []; }
    show(id, newTab);
  }

  function travel(from, to) {
    var id;
    while ((id = from.pop())) {
      if (id !== state.currentId && C.isLive(state, id)) { to.push(state.currentId); show(id); return; }
    }
    renderTabs();
  }

  function closeTab(id) {
    var at = state.tabs.indexOf(id);
    if (at < 0) return;
    state.tabs.splice(at, 1);
    if (id !== state.currentId) { save(); renderTabs(); return; }
    var next = state.tabs[Math.min(at, state.tabs.length - 1)] ||
      state.order.filter(function (x) { return x !== id && C.isLive(state, x); })[0] || id;
    state.currentId = next;
    show(next);
  }

  function newPage(parentId, data, newTab) {
    var page = C.createPage(state, parentId, data);
    if (parentId) {
      state.pages[parentId].blocks.push(C.newBlock('page', { pageId: page.id }));
      expanded[parentId] = true;
    }
    openPage(page.id, newTab);
    if (!page.title) $('#title').focus();
    return page;
  }

  /* ---------- عمليات الكتل ---------- */

  function indexOf(id) {
    var blocks = current().blocks;
    for (var i = 0; i < blocks.length; i++) if (blocks[i].id === id) return i;
    return -1;
  }

  function insertBlocks(at, list, focusOffset) {
    remember();
    Array.prototype.splice.apply(current().blocks, [at, 0].concat(list));
    touch();
    var target = list.filter(function (b) { return b.type !== 'divider' && b.type !== 'page'; })[0];
    renderBlocks(target && target.id, focusOffset === undefined ? 0 : focusOffset);
  }

  function addBelow(id) {
    var i = indexOf(id);
    var b = C.newBlock('text', { indent: current().blocks[i].indent });
    insertBlocks(C.rangeEnd(current().blocks, i), [b]);
    openSlash(b.id, contentOf(b.id), true);
  }

  function removeRange(id) {
    var blocks = current().blocks;
    var i = indexOf(id);
    var block = blocks[i];
    var end = C.rangeEnd(blocks, i);
    remember();
    var removed = blocks.splice(i, end - i);
    /* حذف رابط صفحة فرعية ينقلها إلى المهملات. */
    removed.forEach(function (b) {
      if (b.type === 'page' && state.pages[b.pageId] && state.pages[b.pageId].parentId === state.currentId) C.trashPage(state, b.pageId);
    });
    if (!blocks.length) blocks.push(C.newBlock('text'));
    touch();
    renderTree();
    var next = blocks[Math.min(i, blocks.length - 1)];
    renderBlocks(next.id, 0);
    return block;
  }

  /* يختار صفحة موجودة ليربط بها. */
  function pickPage(done) {
    var list = el('div', { class: 'list' });
    state.order.map(function (pid) { return state.pages[pid]; }).filter(function (p) { return C.isLive(state, p.id) && p.id !== state.currentId; }).forEach(function (p) {
      list.appendChild(el('button', { icon: iconOf(p), onclick: function () { dialog.close(); done(p.id); } }, [label(p)]));
    });
    openDialog(t('w_pickPage'), [list]);
  }

  function turnInto(id, type) {
    var b = current().blocks[indexOf(id)];
    if (type === 'page') {
      var title = C.textOf(b.html).trim();
      var sub = C.createPage(state, state.currentId, { title: title });
      remember();
      b.type = 'page'; b.pageId = sub.id; b.html = '';
      expanded[state.currentId] = true;
      touch();
      saveNow();
      openPage(sub.id);
      return;
    }
    if (type === 'link') { pickPage(function (pid) { remember(); b.type = 'page'; b.pageId = pid; b.html = ''; touch(); renderBlocks(); }); return; }
    remember();
    if (C.DATA_TYPES.indexOf(type) >= 0) {
      b.type = type; b.html = ''; b.data = window.NoonerBlocks.defaults(type);
      /* كتلة فارغة بعدها تبقي مكانًا للكتابة. */
      var next = current().blocks[indexOf(id) + 1];
      if (!next) current().blocks.push(C.newBlock('text'));
      touch();
      renderBlocks();
      return;
    }
    if (type === 'divider') {
      var at = indexOf(id);
      var empty = !C.textOf(b.html);
      var divider = C.newBlock('divider', { indent: b.indent });
      var after = empty ? b : C.newBlock('text', { indent: b.indent });
      current().blocks.splice(empty ? at : at + 1, 0, divider);
      if (!empty) current().blocks.splice(at + 2, 0, after);
      b.type = empty ? 'text' : b.type;
      touch();
      renderBlocks(after.id, 0);
      return;
    }
    if (type === 'code') b.html = C.escapeHtml(C.textOf(b.html));
    b.type = type;
    b.open = true;
    touch();
    renderBlocks(id);
  }

  function indent(id, delta) {
    var blocks = current().blocks;
    var i = indexOf(id);
    var level = blocks[i].indent + delta;
    if (level < 0 || level > C.MAX_INDENT || (delta > 0 && (i === 0 || level > blocks[i - 1].indent + 1))) return;
    var offset = textBeforeCaret(contentOf(id) || document.body).length;
    remember();
    var end = C.rangeEnd(blocks, i);
    for (var k = i; k < end; k++) blocks[k].indent = Math.min(C.MAX_INDENT, Math.max(0, blocks[k].indent + delta));
    if (delta > 0) {
      for (var p = i - 1; p >= 0; p--) {
        if (blocks[p].indent < level) { if (blocks[p].type === 'toggle') blocks[p].open = true; break; }
      }
    }
    touch();
    renderBlocks(id, offset);
  }

  /* ---------- القوائم ---------- */

  function compact() { return innerWidth < 600 || (innerHeight < 500 && innerWidth < 1000); }

  /* على الجوال تظهر القائمة وشريط التنسيق فوق لوحة المفاتيح. */
  function dock(node) {
    var vv = window.visualViewport;
    node.classList.add('docked');
    node.style.left = node.style.top = '';
    node.style.bottom = (vv ? Math.max(0, innerHeight - vv.height - vv.offsetTop) : 0) + 8 + 'px';
    node.style.maxHeight = Math.round((vv ? vv.height : innerHeight) * 0.45) + 'px';
  }

  function closeMenu() {
    menuEl.hidden = true;
    menu = null;
    slash = null;
  }

  function showMenu(anchorRect, entries) {
    menuEl.textContent = '';
    var items = [];
    entries.forEach(function (entry) {
      if (entry.group) { menuEl.appendChild(el('div', { class: 'group', text: entry.group })); return; }
      var btn = el('button', { role: 'menuitem', class: entry.danger ? 'danger' : '', icon: entry.icon }, [el('span', { text: entry.label })]);
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btn.addEventListener('click', function (e) { e.stopPropagation(); var keep = slash; closeMenu(); entry.run(keep); });
      menuEl.appendChild(btn);
      items.push({ node: btn, run: entry.run });
    });
    menuEl.hidden = false;
    menuEl.classList.remove('docked');
    menuEl.style.bottom = menuEl.style.maxHeight = '';
    var w = menuEl.offsetWidth, h = menuEl.offsetHeight;
    var start = I18n.lang() === 'ar' ? anchorRect.right - w : anchorRect.left;
    var left = Math.min(innerWidth - w - 8, Math.max(8, start));
    var top = anchorRect.bottom + 4;
    if (top + h > innerHeight - 8) top = Math.max(8, anchorRect.top - h - 4);
    menuEl.style.left = left + 'px';
    menuEl.style.top = top + 'px';
    if (compact()) dock(menuEl);
    menu = { items: items, index: 0 };
    highlight(0);
  }

  function highlight(i) {
    if (!menu || !menu.items.length) return;
    menu.index = (i + menu.items.length) % menu.items.length;
    menu.items.forEach(function (it, k) { it.node.classList.toggle('active', k === menu.index); });
    menu.items[menu.index].node.scrollIntoView({ block: 'nearest' });
  }

  var KINDS = [
    ['text', 'text نص'], ['h1', 'h1 heading عنوان'], ['h2', 'h2 heading عنوان'], ['h3', 'h3 heading عنوان'],
    ['todo', 'todo check مهام'], ['bullet', 'bullet list نقطية'], ['number', 'number list مرقمة'],
    ['toggle', 'toggle طي'], ['quote', 'quote اقتباس'], ['callout', 'callout note ملاحظة'],
    ['code', 'code كود'], ['divider', 'divider line فاصل'], ['page', 'page صفحة'],
    ['table', 'table جدول'], ['database', 'database board kanban tasks calendar لوحة مهام تقويم'], ['image', 'image picture صورة'],
    ['bookmark', 'bookmark link url رابط'], ['timer', 'timer pomodoro focus مؤقت'], ['link', 'link page mention رابط صفحة'],
    ['command', 'command shell terminal bash npm git أوامر'], ['filetree', 'file tree folders structure ملفات شجرة'],
    ['video', 'video youtube vimeo فيديو يوتيوب'], ['math', 'math latex equation معادلة رياضيات'], ['tabs', 'tabs تبويبات']
  ];

  function openSlash(blockId, node, fromButton) {
    var before = textBeforeCaret(node);
    var query = fromButton ? '' : before.slice(before.lastIndexOf('/') + 1);
    var q = C.fold(query);
    var entries = KINDS.filter(function (k) { return C.fold(t('k_' + k[0]) + ' ' + k[1]).indexOf(q) >= 0; }).map(function (k) {
      return { label: t('k_' + k[0]), run: function (s) { applySlash(s, k[0]); } };
    });
    if (!entries.length) { closeMenu(); return; }
    var start = fromButton ? null : before.lastIndexOf('/');
    var sel = getSelection();
    var rect = sel.rangeCount ? sel.getRangeAt(0).getBoundingClientRect() : null;
    if (!rect || !rect.height) rect = node.getBoundingClientRect();
    showMenu(rect, entries);
    slash = { blockId: blockId, start: start };
  }

  /* يحذف "/استعلام" من الكتلة. */
  function stripSlash(s) {
    var node = contentOf(s.blockId);
    var b = current().blocks[indexOf(s.blockId)];
    if (!node || s.start === null) return;
    var end = textBeforeCaret(node).length;
    if (end <= s.start) end = node.textContent.length;
    var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    var range = document.createRange(), text, seen = 0, started = false;
    while ((text = walker.nextNode())) {
      if (!started && s.start < seen + text.length) { range.setStart(text, s.start - seen); started = true; }
      if (started && end <= seen + text.length) { range.setEnd(text, end - seen); range.deleteContents(); break; }
      seen += text.length;
    }
    b.html = sanitize(node.innerHTML, b.type);
  }

  function applySlash(s, type) {
    stripSlash(s);
    var i = indexOf(s.blockId);
    var b = current().blocks[i];
    if (C.textOf(b.html).trim() && type !== b.type) {
      if (type === 'divider' || type === 'page' || type === 'link' || C.DATA_TYPES.indexOf(type) >= 0) {
        var extra = C.newBlock('text', { indent: b.indent });
        insertBlocks(C.rangeEnd(current().blocks, i), [extra]);
        turnInto(extra.id, type);
        return;
      }
    }
    turnInto(s.blockId, type);
  }

  function blockMenu(id, anchor) {
    var b = current().blocks[indexOf(id)];
    var entries = [
      { label: t('addBlock'), run: function () { addBelow(id); } },
      { label: t('duplicate'), run: function () { var i = indexOf(id); var end = C.rangeEnd(current().blocks, i); var copies = C.cloneBlocks(current().blocks.slice(i, end)).filter(function (x) { return x.type !== 'page'; }); if (copies.length) insertBlocks(end, copies); } },
      { label: t('moveUp'), run: function () { shift(id, -1); } },
      { label: t('moveDown'), run: function () { shift(id, 1); } },
      { label: t('indent'), run: function () { indent(id, 1); } },
      { label: t('outdent'), run: function () { indent(id, -1); } },
      { label: t('delete'), icon: 'trash-2', danger: true, run: function () { removeRange(id); } }
    ];
    if (b.type === 'todo' && window.NoonerDay) entries.unshift({ label: window.NoonerDay.label('due'), icon: 'calendar', run: function () { window.NoonerDay.edit(b, function () { touch(); renderBlocks(); }); } });
    if (b.type !== 'divider' && b.type !== 'page' && !b.data) {
      entries.push({ group: t('turnInto') });
      KINDS.filter(function (k) { return k[0] !== b.type && k[0] !== 'divider' && k[0] !== 'link' && C.DATA_TYPES.indexOf(k[0]) < 0; }).forEach(function (k) {
        entries.push({ label: t('k_' + k[0]), run: function () { turnInto(id, k[0]); } });
      });
      entries.push({ group: t('color') });
      [['', 'c_none'], ['gray', 'c_gray'], ['red', 'c_red'], ['green', 'c_green'], ['blue', 'c_blue'], ['yellow-bg', 'c_yellow'], ['blue-bg', 'c_bluebg']].forEach(function (c) {
        entries.push({ label: t(c[1]), run: function () { remember(); current().blocks[indexOf(id)].color = c[0]; touch(); renderBlocks(); } });
      });
    }
    showMenu(anchor.getBoundingClientRect(), entries);
  }

  function shift(id, direction) {
    var blocks = current().blocks;
    var i = indexOf(id);
    var to;
    if (direction < 0) {
      to = i - 1;
      while (to > 0 && blocks[to].indent > blocks[i].indent) to--;
      if (to < 0) return;
    } else {
      var end = C.rangeEnd(blocks, i);
      if (end >= blocks.length) return;
      to = C.rangeEnd(blocks, end);
    }
    remember();
    current().blocks = C.moveRange(blocks, i, to);
    touch();
    renderBlocks(id);
  }

  /* ---------- أحداث المحرر ---------- */

  function blockFrom(target) {
    var content = target.closest && target.closest('.content');
    if (!content) return null;
    var id = content.parentNode.dataset.id;
    return { node: content, id: id, block: current().blocks[indexOf(id)] };
  }

  blocksEl.addEventListener('beforeinput', function () {
    if (!typingTimer) remember();
    clearTimeout(typingTimer);
    typingTimer = setTimeout(function () { typingTimer = null; }, 700);
  });

  blocksEl.addEventListener('input', function (e) {
    var f = blockFrom(e.target);
    if (!f) return;
    var b = f.block;
    if (!f.node.textContent && b.type !== 'code') f.node.innerHTML = '';
    b.html = sanitize(f.node.innerHTML, b.type);
    touch();
    updateCounts();
    var before = textBeforeCaret(f.node);
    if (b.type === 'text') {
      var type = C.shortcutFor(before);
      if (type) {
        cutPrefix(f.node, before.length);
        b.html = sanitize(f.node.innerHTML);
        closeMenu();
        turnInto(f.id, type);
        return;
      }
    }
    if (b.type === 'code') return;
    if (!slash && /^insert/.test(e.inputType || '') && /(^|\s)\/$/.test(before)) openSlash(f.id, f.node);
    else if (slash && slash.blockId === f.id) {
      if (before.charAt(slash.start) !== '/' || /\s$/.test(before)) closeMenu();
      else openSlash(f.id, f.node);
    }
  });

  function cutPrefix(node, length) {
    setCaret(node, length);
    var sel = getSelection();
    var range = document.createRange();
    range.selectNodeContents(node);
    range.setEnd(sel.anchorNode, sel.anchorOffset);
    range.deleteContents();
  }

  function neighbour(id, direction) {
    var rows = Array.prototype.slice.call(blocksEl.querySelectorAll('.content'));
    var i = rows.indexOf(contentOf(id));
    return rows[i + direction];
  }

  function onEdge(node, direction) {
    var sel = getSelection();
    if (!sel.rangeCount) return false;
    var caret = sel.getRangeAt(0).getBoundingClientRect();
    if (!caret.height) return true;
    var box = node.getBoundingClientRect();
    return direction < 0 ? caret.top - box.top < caret.height : box.bottom - caret.bottom < caret.height;
  }

  blocksEl.addEventListener('keydown', function (e) {
    var f = blockFrom(e.target);
    if (!f || e.isComposing) return;
    var b = f.block, i = indexOf(f.id);

    if (menu) {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(menu.index + 1); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); highlight(menu.index - 1); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); menu.items[menu.index].node.click(); return; }
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
    }

    if (e.key === 'Tab') { e.preventDefault(); indent(f.id, e.shiftKey ? -1 : 1); return; }

    if (e.key === 'Enter') {
      if (b.type === 'code' && !e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.shiftKey) { document.execCommand('insertLineBreak'); return; }
      pressEnter(f);
      return;
    }

    if (e.key === 'Backspace' && atStartOfBlock(f)) {
      e.preventDefault();
      pressBackspace(f);
      return;
    }

    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
      var dir = e.key === 'ArrowUp' ? -1 : 1;
      if (!onEdge(f.node, dir)) return;
      var other = neighbour(f.id, dir);
      if (other) { e.preventDefault(); setCaret(other, dir < 0 ? 'end' : 0); }
      else if (dir < 0) { e.preventDefault(); setCaret($('#title'), 'end'); }
    }
  });

  function atStartOfBlock(f) { return getSelection().isCollapsed && textBeforeCaret(f.node) === ''; }

  function pressEnter(f) {
    var b = f.block, i = indexOf(f.id);
    var isList = ['bullet', 'number', 'todo'].indexOf(b.type) >= 0;
    if (!C.textOf(b.html) && b.type !== 'text' && b.type !== 'code') {
      if (b.indent) indent(f.id, -1); else turnInto(f.id, 'text');
      return;
    }
    remember();
    var atStart = textBeforeCaret(f.node) === '' && C.textOf(b.html) !== '';
    if (atStart && b.type !== 'code') {
      insertBlocks(i, [C.newBlock(isList ? b.type : 'text', { indent: b.indent })]);
      focusBlock(f.id, 0);
      return;
    }
    var rest = b.type === 'code' ? '' : cutAfterCaret(f.node);
    b.html = sanitize(f.node.innerHTML, b.type);
    var childIndent = b.type === 'toggle' && b.open ? Math.min(C.MAX_INDENT, b.indent + 1) : b.indent;
    var next = C.newBlock(isList ? b.type : 'text', { html: rest, indent: childIndent });
    var at = b.type === 'toggle' && !b.open ? C.rangeEnd(current().blocks, i) : i + 1;
    insertBlocks(at, [next]);
  }

  function pressBackspace(f) {
    var b = f.block, i = indexOf(f.id);
    if (b.type !== 'text') { turnInto(f.id, 'text'); return; }
    if (b.indent) { indent(f.id, -1); return; }
    if (i === 0) return;
    var prev = current().blocks[i - 1];
    if (C.visibleBlocks(current().blocks).indexOf(prev) < 0) return;
    if (prev.type === 'divider') { remember(); current().blocks.splice(i - 1, 1); touch(); renderBlocks(b.id, 0); return; }
    if (prev.type === 'page') { if (!C.textOf(b.html)) removeRange(b.id); return; }
    remember();
    var offset = C.textOf(prev.html).replace(/\n/g, '').length;
    prev.html = sanitize(prev.html + b.html, prev.type);
    current().blocks.splice(i, 1);
    touch();
    renderBlocks(prev.id, offset);
  }

  /* لوحات مفاتيح الجوال لا ترسل Enter وBackspace دائمًا في keydown. */
  blocksEl.addEventListener('beforeinput', function (e) {
    var f = blockFrom(e.target);
    if (!f || f.block.type === 'code') return;
    if (e.inputType === 'insertParagraph') { e.preventDefault(); pressEnter(f); }
    else if (e.inputType === 'deleteContentBackward' && atStartOfBlock(f)) { e.preventDefault(); pressBackspace(f); }
  });

  /* اللصق نص صرف فقط، والأسطر المتعددة تصير كتلًا. */
  blocksEl.addEventListener('paste', function (e) {
    var f = blockFrom(e.target);
    if (!f) return;
    e.preventDefault();
    var text = e.clipboardData.getData('text/plain').slice(0, 200000);
    if (!text) return;
    if (f.block.type === 'code' || text.indexOf('\n') < 0) { document.execCommand('insertText', false, text); return; }
    var list = C.markdownToBlocks(text);
    if (!list.length) return;
    list.forEach(function (b) { b.indent = Math.min(C.MAX_INDENT, b.indent + f.block.indent); });
    var i = indexOf(f.id);
    var empty = !C.textOf(f.block.html);
    insertBlocks(empty ? i : i + 1, list, 'end');
    if (empty) { current().blocks.splice(indexOf(f.id), 1); touch(); renderBlocks(); }
  });

  blocksEl.addEventListener('click', function (e) {
    var link = e.target.closest('.content a');
    if (link && (e.ctrlKey || e.metaKey)) { e.preventDefault(); window.open(link.href, '_blank', 'noopener'); }
  });

  function clearDrop() {
    Array.prototype.forEach.call(blocksEl.children, function (n) { n.classList.remove('drop-before', 'drop-after', 'dragging'); });
  }

  function startDrag(e, id, grip) {
    if (e.button) return;
    drag = { id: id, x: e.clientX, y: e.clientY, moved: false, target: null };
    justDragged = false;
    try { grip.setPointerCapture(e.pointerId); } catch (error) { /* المؤشر انتهى */ }
  }

  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 7) return;
    drag.moved = true;
    closeMenu();
    clearDrop();
    var rows = Array.prototype.slice.call(blocksEl.children);
    var row = rows.filter(function (n) { return e.clientY < n.getBoundingClientRect().bottom; })[0] || rows[rows.length - 1];
    var box = row.getBoundingClientRect();
    var after = e.clientY > box.top + box.height / 2;
    drag.target = { id: row.dataset.id, after: after };
    row.classList.add(after ? 'drop-after' : 'drop-before');
    var page = $('#page'), view = page.getBoundingClientRect();
    if (e.clientY < view.top + 50) page.scrollTop -= 12;
    else if (e.clientY > view.bottom - 50) page.scrollTop += 12;
  });

  function endDrag(e) {
    if (!drag) return;
    var done = drag;
    drag = null;
    clearDrop();
    if (!done.moved) return;
    justDragged = true;
    setTimeout(function () { justDragged = false; }, 50);
    if (e.type === 'pointerup' && done.target) moveBlock(done.id, done.target.id, done.target.after);
  }
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  function moveBlock(fromId, toId, after) {
    var blocks = current().blocks;
    var from = indexOf(fromId), to = indexOf(toId);
    if (from < 0 || to < 0 || from === to) return;
    if (to > from && to < C.rangeEnd(blocks, from)) return;
    if (after) to = C.rangeEnd(blocks, to);
    remember();
    current().blocks = C.moveRange(blocks, from, to);
    touch();
    renderBlocks();
  }

  $('#tail').addEventListener('click', function () {
    var blocks = current().blocks;
    var last = blocks[blocks.length - 1];
    if (last.type === 'text' && !last.html && !last.indent) focusBlock(last.id);
    else insertBlocks(blocks.length, [C.newBlock('text')]);
  });

  $('#title').addEventListener('input', function () {
    current().title = this.textContent.replace(/\n/g, ' ').slice(0, 300);
    if (!this.textContent) this.innerHTML = '';
    touch();
    renderHeader();
    renderTree();
  });
  $('#title').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    var first = blocksEl.querySelector('.content');
    if (e.key === 'Enter') insertBlocks(0, [C.newBlock('text')]);
    else if (first) setCaret(first, 0);
  });

  /* ---------- شريط التنسيق ---------- */

  var toolbar = $('#toolbar');
  var savedRange = null;

  function updateToolbar() {
    var sel = getSelection();
    var node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
    var f = node && blockFrom(node);
    if (sel.isCollapsed || !f || f.block.type === 'code' || !f.node.contains(sel.focusNode)) { toolbar.hidden = true; return; }
    savedRange = sel.getRangeAt(0).cloneRange();
    var rect = savedRange.getBoundingClientRect();
    toolbar.hidden = false;
    toolbar.classList.remove('docked');
    toolbar.style.bottom = toolbar.style.maxHeight = '';
    if (compact()) { dock(toolbar); return; }
    toolbar.style.left = Math.min(innerWidth - toolbar.offsetWidth - 8, Math.max(8, rect.left + rect.width / 2 - toolbar.offsetWidth / 2)) + 'px';
    toolbar.style.top = Math.max(8, rect.top - toolbar.offsetHeight - 6) + 'px';
  }
  document.addEventListener('selectionchange', updateToolbar);
  $('#page').addEventListener('scroll', function () { toolbar.hidden = true; closeMenu(); });
  toolbar.addEventListener('mousedown', function (e) { e.preventDefault(); });
  toolbar.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-cmd]');
    var sel = getSelection();
    if (!btn || !savedRange) return;
    var anchor = savedRange.startContainer.nodeType === 1 ? savedRange.startContainer : savedRange.startContainer.parentElement;
    var f = blockFrom(anchor);
    if (!f) return;
    var cmd = btn.dataset.cmd;
    var commit = function () { f.block.html = sanitize(f.node.innerHTML); touch(); };
    remember();
    if (cmd === 'code') {
      var text = savedRange.toString();
      var code = document.createElement('code');
      code.textContent = text;
      savedRange.deleteContents();
      savedRange.insertNode(code);
      commit();
    } else if (cmd === 'link') {
      var range = savedRange.cloneRange();
      prompt(t('linkPrompt'), 'https://', function (url) {
        if (!/^(https?:\/\/|mailto:)\S+$/i.test(url)) { toast(t('badLink')); return; }
        f.node.focus();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('createLink', false, url);
        commit();
        renderBlocks();
      });
    } else {
      document.execCommand(cmd);
      commit();
    }
  });

  /* ---------- النوافذ ---------- */

  function openDialog(title, body, actions) {
    dialog.textContent = '';
    dialog.appendChild(el('h3', { text: title }));
    body.forEach(function (n) { dialog.appendChild(n); });
    var bar = el('div', { class: 'actions' });
    (actions || []).forEach(function (a) { bar.appendChild(a); });
    bar.appendChild(el('button', { class: 'btn', text: t('close'), onclick: function () { dialog.close(); } }));
    dialog.appendChild(bar);
    if (!dialog.open) dialog.showModal();
  }

  function confirmBox(message, onOk) {
    openDialog(t('confirmTitle'), [el('p', { text: message })], [el('button', { class: 'btn primary', text: t('confirm'), onclick: function () { dialog.close(); onOk(); } })]);
  }

  function prompt(title, value, onOk) {
    var input = el('input', { type: 'text', 'aria-label': title });
    input.value = value;
    var done = function () { dialog.close(); onOk(input.value.trim()); };
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); done(); } });
    openDialog(title, [input], [el('button', { class: 'btn primary', text: t('ok'), onclick: done })]);
    input.focus();
    input.select();
  }

  function openSearch(newTab) {
    var input = el('input', { type: 'search', placeholder: t('searchPlaceholder'), 'aria-label': t('search') });
    var list = el('div', { class: 'list' });
    var index = 0, results = [];
    var go = function (r) { dialog.close(); openPage(r.page.id, newTab); };
    var draw = function () {
      list.textContent = '';
      results.forEach(function (r, i) {
        list.appendChild(el('button', { class: i === index ? 'active' : '', icon: iconOf(r.page), onclick: function () { go(r); } }, [label(r.page), el('small', { dir: 'auto', text: r.snippet })]));
      });
      if (!results.length) list.appendChild(el('p', { class: 'muted', text: t('noResults') }));
    };
    var run = function () { results = C.search(state, input.value); index = 0; draw(); };
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); index = Math.min(results.length - 1, index + 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); index = Math.max(0, index - 1); draw(); }
      else if (e.key === 'Enter' && results[index]) { e.preventDefault(); go(results[index]); }
    });
    openDialog(t('search'), [input, list], newTab ? [el('button', { class: 'btn primary', text: t('newPage'), onclick: function () { dialog.close(); newPage(null, undefined, true); } })] : []);
    run();
    input.focus();
  }

  function openTrash() {
    var list = el('div', { class: 'list' });
    var trashed = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return p.trashedAt; });
    trashed.forEach(function (p) {
      list.appendChild(el('div', { class: 'row' }, [
        el('span', { class: 'name', icon: iconOf(p) }, [label(p)]),
        el('button', { class: 'btn', text: t('restoreOne'), onclick: function () { C.restorePage(state, p.id); save(); openPage(p.id); dialog.close(); } }),
        el('button', { class: 'btn danger', text: t('deleteForever'), onclick: function () {
          confirmBox(t('confirmDelete', { name: titleOf(p) }), function () { [p.id].concat(C.descendants(state, p.id)).forEach(function (id) { if (window.NoonerSafe) window.NoonerSafe.drop(id); }); if (window.NoonerBook) window.NoonerBook.drop([p.id].concat(C.descendants(state, p.id))); C.deleteForever(state, p.id); save(); render(); openTrash(); });
        } })
      ]));
    });
    if (!trashed.length) list.appendChild(el('p', { class: 'muted', text: t('trashEmpty') }));
    openDialog(t('trash'), [list]);
  }

  var TEMPLATES = [
    { key: 't_doc', icon: 'book-open', nav: 'nav_docs' }, { key: 't_project', icon: 'briefcase', nav: 'nav_projects' },
    { key: 't_tasks', icon: 'circle-check', nav: 'nav_tasks' }, { key: 't_meeting', icon: 'calendar', nav: 'nav_meetings' },
    { key: 't_week', icon: 'square-check' }, { key: 't_study', icon: 'lightbulb' },
    { key: 't_board', icon: 'layout-dashboard', nav: 'nav_boards', special: 'board' }, { key: 't_tracker', icon: 'chart-column', special: 'tracker' },
    { key: 't_dev', icon: 'terminal', nav: 'nav_dev', special: 'dev' }, { key: 't_sprint', icon: 'git-branch', nav: 'nav_sprint', special: 'sprint' },
    { key: 't_api', icon: 'code', special: 'api' }, { key: 't_bug', icon: 'target', special: 'bug' }, { key: 't_release', icon: 'rocket' },
    { key: 't_course', icon: 'book-open', nav: 'nav_course', special: 'course' }, { key: 't_crm', icon: 'briefcase', special: 'crm' },
    { key: 't_habits', icon: 'heart', special: 'habits' }, { key: 't_goals', icon: 'target', special: 'goals' }, { key: 't_events', icon: 'calendar', special: 'events' }
  ];

  /* ---------- قوالب التخطيط للبرمجة ---------- */

  function dbBlock(view, cols, rows) {
    var data = { view: view, rows: [], cols: cols.map(function (c, i) { var col = { id: 'c' + (i + 1), n: c.n, t: c.t }; if (c.o) col.o = c.o; return col; }) };
    rows.forEach(function (r) {
      var cells = {};
      r.forEach(function (v, i) { if (v !== '' && v !== undefined) cells['c' + (i + 1)] = v; });
      data.rows.push({ id: C.uid(), c: cells });
    });
    return C.newBlock('database', { data: data });
  }

  function devPage(key, icon, blocks) { return { title: t(key), icon: icon, blocks: templateBlocks(t(key + 'Body')).concat(blocks, [C.newBlock('text')]) }; }

  function sprintTemplate() {
    var db = dbBlock('board', [
      { n: t('w_name'), t: 'text' }, { n: t('w_status'), t: 'select', o: [t('w_backlog'), t('w_doing'), t('w_review'), t('w_s3')] },
      { n: t('w_type'), t: 'select', o: [t('w_feature'), t('w_bugT'), t('w_chore')] }, { n: t('w_points'), t: 'number' }, { n: t('w_due'), t: 'date' }
    ], [
      [t('w_untitledItem') + ' 1', t('w_doing'), t('w_feature'), '5', ''], [t('w_untitledItem') + ' 2', t('w_backlog'), t('w_bugT'), '2', ''], [t('w_untitledItem') + ' 3', t('w_backlog'), t('w_chore'), '1', '']
    ]);
    return devPage('t_sprint', 'git-branch', [db]);
  }

  function bugTemplate() {
    var db = dbBlock('table', [
      { n: t('w_name'), t: 'text' }, { n: t('w_status'), t: 'select', o: [t('w_open'), t('w_investigating'), t('w_fixed')] },
      { n: t('w_severity'), t: 'select', o: [t('w_sLow'), t('w_sMed'), t('w_sHigh'), t('w_sCrit')] }, { n: t('w_reported'), t: 'date' }
    ], [[t('w_untitledItem') + ' 1', t('w_open'), t('w_sHigh'), '']]);
    return devPage('t_bug', 'target', [db]);
  }

  function crmTemplate() {
    return devPage('t_crm', 'briefcase', [dbBlock('board', [
      { n: t('w_name'), t: 'text' }, { n: t('w_status'), t: 'select', o: t('w_crmStages').split('|') }, { n: t('w_contact'), t: 'text' },
      { n: t('w_value'), t: 'number' }, { n: t('w_followUp'), t: 'date' }
    ], [])]);
  }

  function habitsTemplate() {
    var days = t('w_days').split('|').map(function (d) { return { n: d, t: 'check' }; });
    return devPage('t_habits', 'heart', [dbBlock('table', [{ n: t('w_habit'), t: 'text' }].concat(days), t('w_habitList').split('|').map(function (h) { return [h]; }))]);
  }

  function goalsTemplate() {
    return devPage('t_goals', 'target', [dbBlock('table', [
      { n: t('w_goal'), t: 'text' }, { n: t('w_status'), t: 'select', o: [t('w_s1'), t('w_s2'), t('w_s3')] },
      { n: t('w_target'), t: 'number' }, { n: t('w_current'), t: 'number' }, { n: t('w_due'), t: 'date' }
    ], [[t('w_goal') + ' 1', t('w_s1'), '100', '0', '']])]);
  }

  function eventsTemplate() {
    return devPage('t_events', 'calendar', [dbBlock('calendar', [
      { n: t('w_event'), t: 'text' }, { n: t('w_date'), t: 'date' }, { n: t('w_place'), t: 'text' }
    ], [])]);
  }

  /* دورة: صفحة رئيسية وثلاثة دروس كصفحات فرعية، تُقرأ بالترتيب في وضع القراءة. */
  function newCourse() {
    var course = C.createPage(state, null, { title: t('t_course'), icon: 'book-open', blocks: templateBlocks(t('t_courseBody')) });
    for (var i = 1; i <= 3; i++) {
      var lesson = C.createPage(state, course.id, { title: t('w_lesson') + ' ' + i, icon: 'file-text', blocks: templateBlocks(t('w_lessonBody')).concat([C.newBlock('video'), C.newBlock('text')]) });
      course.blocks.push(C.newBlock('page', { pageId: lesson.id }));
    }
    openPage(course.id);
  }

  function apiTemplate() {
    var tbl = C.newBlock('table', { data: { h: true, rows: [[t('w_method'), t('w_path'), t('w_desc'), t('w_auth')], ['GET', '/api/items', '', 'token'], ['POST', '/api/items', '', 'token'], ['DELETE', '/api/items/:id', '', 'token']] } });
    return devPage('t_api', 'code', [tbl]);
  }

  function devTemplate() {
    var cmds = C.newBlock('command', { data: { lines: ['git checkout -b feat/my-change', 'npm install', 'npm test'].map(function (c) { return { c: c, d: false }; }) } });
    var tree = C.newBlock('filetree');
    return devPage('t_dev', 'terminal', [C.newBlock('h2', { html: t('k_command') }), cmds, C.newBlock('h2', { html: t('k_filetree') }), tree]);
  }

  /* لوح عصف ذهني جاهز: عنوان وأربع ملاحظات مترابطة. */
  function boardTemplate() {
    var names = t('t_boardBody').split('|'), colors = ['#ef4444', '#eab308', '#22c55e', '#3b82f6'];
    var items = [{ id: C.uid(), t: 'text', x: -260, y: -230, w: 420, h: 40, c: '#f0efed', tx: t('t_board'), fs: 32, z: 1 }];
    names.forEach(function (name, i) {
      items.push({ id: C.uid(), t: 'sticky', x: -330 + i * 200, y: -110, w: 170, h: 170, c: colors[i % 4], tx: name, z: 2 + i });
    });
    var conns = [0, 1, 2].map(function (i) { return { id: C.uid(), a: items[1 + i].id, b: items[2 + i].id, c: '#8e8b86', ar: true }; });
    return { title: t('t_board'), icon: 'layout-dashboard', kind: 'board', board: { items: items, conns: conns, vx: 0, vy: 0, z: 1 } };
  }

  function trackerTemplate() {
    var block = C.newBlock('database', { data: window.NoonerBlocks.defaults('database') });
    var d = block.data;
    [[t('w_s1'), t('w_p3')], [t('w_s2'), t('w_p2')], [t('w_s3'), t('w_p1')]].forEach(function (x, i) {
      var cells = {}; cells[d.cols[0].id] = t('w_untitledItem') + ' ' + (i + 1); cells[d.cols[1].id] = x[0]; cells[d.cols[2].id] = x[1];
      d.rows.push({ id: C.uid(), c: cells });
    });
    return { title: t('t_tracker'), icon: 'chart-column', blocks: templateBlocks(t('t_trackerBody')).concat([block, C.newBlock('text')]) };
  }

  function newBoard() { return newPage(null, { title: '', icon: 'layout-dashboard', kind: 'board' }); }

  function fromTemplate(tpl) {
    if (tpl.special === 'board') { newPage(null, boardTemplate()); return; }
    if (tpl.special === 'tracker') { newPage(null, trackerTemplate()); return; }
    if (tpl.special === 'dev') { newPage(null, devTemplate()); return; }
    if (tpl.special === 'sprint') { newPage(null, sprintTemplate()); return; }
    if (tpl.special === 'bug') { newPage(null, bugTemplate()); return; }
    if (tpl.special === 'api') { newPage(null, apiTemplate()); return; }
    if (tpl.special === 'course') { newCourse(); return; }
    if (tpl.special === 'crm') { newPage(null, crmTemplate()); return; }
    if (tpl.special === 'habits') { newPage(null, habitsTemplate()); return; }
    if (tpl.special === 'goals') { newPage(null, goalsTemplate()); return; }
    if (tpl.special === 'events') { newPage(null, eventsTemplate()); return; }
    newPage(null, { title: t(tpl.key), icon: tpl.icon, blocks: templateBlocks(t(tpl.key + 'Body')) });
  }

  function renderTemplates() {
    var box = $('#templateNav');
    box.textContent = '';
    TEMPLATES.filter(function (x) { return x.nav; }).forEach(function (tpl) {
      box.appendChild(el('button', { class: 'side-item', icon: tpl.icon, onclick: function () { fromTemplate(tpl); } }, [el('span', { text: t(tpl.nav) })]));
    });
  }

  function templateBlocks(md) {
    /* يحافظ على العناصر الفارغة في القالب. */
    return C.markdownToBlocks(md.replace(/^(- \[ \]|-|\d\.|>) *$/gm, '$1 ​')).map(function (b) {
      b.html = b.html.replace(/​/g, '');
      return b;
    });
  }

  function openTemplates() {
    var list = el('div', { class: 'list' });
    TEMPLATES.forEach(function (tpl) {
      list.appendChild(el('button', { icon: tpl.icon, onclick: function () { dialog.close(); fromTemplate(tpl); } }, [el('span', { text: t(tpl.key) })]));
    });
    openDialog(t('templateDialog'), [list]);
  }

  function download(name, text, type) {
    var a = el('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type }));
    a.download = name;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  function pageMarkdown() {
    var page = current();
    return '# ' + titleOf(page) + '\n\n' + C.blocksToMarkdown(page.blocks, function (id) { return state.pages[id] && titleOf(state.pages[id]); }, t('page'));
  }

  function copyText(text, message) {
    var fail = function () { toast(t('copyFailed')); };
    if (!navigator.clipboard) { fail(); return; }
    navigator.clipboard.writeText(text).then(function () { toast(message); }, fail);
  }

  function toggleFavorite() {
    current().favorite = !current().favorite;
    touch();
    renderHeader();
    renderTree();
  }

  $('#favBtn').addEventListener('click', toggleFavorite);
  $('#linkBtn').addEventListener('click', function () {
    copyText(location.href.split('#')[0] + '#' + state.currentId, t('linkCopied'));
  });
  $('#shareBtn').addEventListener('click', function () {
    if (current().book && window.NoonerBook) { window.NoonerBook.share(); return; }
    var data = { title: titleOf(current()), text: pageMarkdown() };
    if (navigator.share && matchMedia('(pointer: coarse)').matches) navigator.share(data).catch(function () {});
    else copyText(data.text, t('pageCopied'));
  });

  $('#pageMenuBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    var page = current();
    showMenu(this.getBoundingClientRect(), [
      { label: page.favorite ? t('favRemove') : t('favAdd'), icon: 'star', run: toggleFavorite },
      { label: t('duplicatePage'), icon: 'copy', run: function () {
        var copy = C.duplicatePage(state, page.id), open = function () { save(); openPage(copy.id); };
        if (window.NoonerBook) window.NoonerBook.copied([copy.id].concat(C.descendants(state, copy.id))).then(open); else open();
      } },
      { label: t('moveTo'), icon: 'arrow-up-right', run: function () {
        var list = el('div', { class: 'list' });
        var blocked = [page.id].concat(C.descendants(state, page.id));
        [{ id: null, icon: 'house', title: t('topLevel'), blocks: [] }].concat(state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return C.isLive(state, p.id) && blocked.indexOf(p.id) < 0; })).forEach(function (p) {
          list.appendChild(el('button', { icon: p.id ? iconOf(p) : p.icon, onclick: function () {
            var old = state.pages[page.parentId];
            if (C.movePage(state, page.id, p.id)) {
              if (old) old.blocks = old.blocks.filter(function (b) { return b.pageId !== page.id; });
              if (old && !old.blocks.length) old.blocks.push(C.newBlock('text'));
              if (p.id) state.pages[p.id].blocks.push(C.newBlock('page', { pageId: page.id }));
              histories = {};
              save(); render();
            }
            dialog.close();
          } }, [label(p)]));
        });
        openDialog(t('moveDialog'), [list]);
      } },
      page.book ? null : page.board
        ? { label: t('w_exportPng'), icon: 'download', run: function () { window.NoonerBoard.exportPng(); } }
        : { label: t('w_printPdf'), icon: 'printer', run: function () { window.print(); } },
      { label: t('exportMd'), icon: 'file-output', run: function () { download(titleOf(page).replace(/[\\/:*?"<>|]/g, '-') + '.md', pageMarkdown(), 'text/markdown;charset=utf-8'); } },
    ].filter(function (x) { return x && (!page.book || x.icon !== 'file-output'); }).filter(function (x) { return !page.lock || (window.NoonerSafe && window.NoonerSafe.isOpen(page.id)) || x.icon !== 'file-output'; })
      .concat(window.NoonerDay ? window.NoonerDay.menu(page) : [], window.NoonerSafe ? window.NoonerSafe.menu(page) : [], window.NoonerTemp ? window.NoonerTemp.menu(page) : [], page.book && window.NoonerBook ? window.NoonerBook.menu() : [], window.NoonerKnow ? window.NoonerKnow.menu(page) : [], [
      { label: t('toTrash'), icon: 'trash-2', danger: true, run: function () { C.trashPage(state, page.id); state.currentId = page.parentId; save(); render(); toast(t('movedToTrash')); } }
    ]));
  });

  $('#pageIcon').addEventListener('click', function (e) {
    e.stopPropagation();
    var box = el('div', { class: 'icon-grid' });
    C.ICONS.forEach(function (name) {
      box.appendChild(el('button', { 'aria-label': name, icon: name, size: 24, onclick: function () {
        current().icon = name; touch(); renderHeader(); renderTree(); dialog.close();
      } }));
    });
    openDialog(t('changeIcon'), [box]);
  });

  function toggleSidebar() {
    var narrow = matchMedia('(max-width: 860px), (max-height: 500px) and (max-width: 1000px)').matches;
    document.body.classList.toggle(narrow ? 'side-open' : 'side-closed');
  }

  /* سماكة الخط: عادي افتراضيًا، والعريض خيار محفوظ على الجهاز. */
  var WEIGHT = 'nooner.weight.v1';
  function isBold() { try { return localStorage.getItem(WEIGHT) === 'bold'; } catch (e) { return false; } }
  function applyWeight() { document.documentElement.dataset.weight = isBold() ? 'bold' : 'light'; }
  function toggleWeight() {
    try { localStorage.setItem(WEIGHT, isBold() ? 'light' : 'bold'); } catch (e) { /* ممتلئ */ }
    applyWeight();
  }
  applyWeight();

  function toggleTheme() { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); save(); }

  function backup() {
    state.flags.backedUp = true;
    saveNow();
    download('nooner-backup.json', JSON.stringify(C.sealed(state)), 'application/json');
    if (window.NoonerBook && state.order.some(function (id) { return state.pages[id].book; })) toast(window.NoonerBook.backupNote());
    renderStart();
  }

  function switchLanguage() {
    var plain = function (blocks) { return C.blocksToMarkdown(blocks); };
    var seeds = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) {
      return p.title === t('seedTitle') && plain(p.blocks) === plain(seedBlocks());
    });
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    window.I18n.apply(state.lang);
    if (window.NoonerBook) window.NoonerBook.label();
    seeds.forEach(function (p) { p.title = t('seedTitle'); p.blocks = seedBlocks(); delete histories[p.id]; });
    saveNow();
    closeMenu();
    $('#title').textContent = current().title;
    renderTemplates();
    render();
  }

  /* نافذة الإعدادات: المظهر يتغير فورًا وتبقى مفتوحة، وبقية الأوامر تغلقها. */
  function openSettings() {
    var pick = function (name, options) {
      return el('div', { class: 'set-row', role: 'group', 'aria-label': name }, [el('span', { text: name }), el('div', { class: 'set-pick' }, options.map(function (o) {
        return el('button', { class: o[1] ? 'on' : '', 'aria-pressed': String(o[1]), text: o[0], onclick: function () { if (o[1]) return; o[2](); openSettings(); } });
      }))]);
    };
    var item = function (name, icon, run) { return el('button', { icon: icon, onclick: function () { dialog.close(); run(); } }, [el('span', { text: name })]); };
    var ar = state.lang === 'ar', dark = state.theme === 'dark', more = (window.NoonerSafe ? window.NoonerSafe.data() : []).concat(window.NoonerKnow ? window.NoonerKnow.data() : []);
    openDialog(t('settings'), [
      el('h4', { text: t('setLook') }),
      pick(t('setLang'), [['العربية', ar, switchLanguage], ['English', !ar, switchLanguage]]),
      pick(t('setTheme'), [[t('dark'), dark, toggleTheme], [t('light'), !dark, toggleTheme]]),
      pick(t('setText'), [[t('normalText'), !isBold(), toggleWeight], [t('heavyText'), isBold(), toggleWeight]]),
      el('div', {}, window.NoonerDay ? [window.NoonerDay.reminders(openSettings)] : []),
      el('h4', { text: t('setData') }),
      el('div', { class: 'list' }, [
        item(t('backup'), 'download', backup),
        item(t('restore'), 'upload', function () { $('#importFile').click(); })
      ].concat(more.map(function (x) { return item(x.label, x.icon, x.run); }), (window.NoonerTour ? [item(window.NoonerTour.label(), 'presentation', window.NoonerTour.open)] : []).concat([item(t('trash'), 'trash-2', openTrash), item(t('help'), 'circle-help', showHelp)])))
    ]);
  }

  function showHelp() {
    var list = el('div', { class: 'help' });
    [['/', 'help_slash'], ['Ctrl K', 'search'], ['Ctrl J', 'help_capture'], ['Ctrl Z', 'help_undo'], ['Tab', 'indent'], ['# + Space', 'ph_h1'], ['[] + Space', 'k_todo'], ['- + Space', 'k_bullet']].forEach(function (row) {
      list.appendChild(el('div', {}, [el('kbd', { dir: 'ltr', text: row[0] }), el('span', { text: t(row[1]) })]));
    });
    openDialog(t('help'), [list, el('p', { class: 'muted', text: t('localNote') })], window.NoonerTour ? [el('button', { class: 'btn primary', text: window.NoonerTour.label(), onclick: window.NoonerTour.open })] : []);
  }

  var on = function (selector, handler) { $(selector).addEventListener('click', handler); };
  on('#newPageBtn', function () { newPage(null); });
  on('#composeBtn', function () { newPage(null); });
  on('#newTabBtn', function () { openSearch(true); });
  on('#searchBtn', function () { openSearch(); });
  on('#newBoardBtn', function () { newBoard(); });
  on('#templatesBtn', openTemplates);
  on('#appsBtn', openTemplates);
  on('#trashBtn', openTrash);
  on('#helpBtn', showHelp);
  on('#settingsBtn', openSettings);
  on('#homeBtn', function () {
    var home = state.order.filter(function (id) { return C.isLive(state, id) && !state.pages[id].parentId; })[0];
    if (home) openPage(home);
  });
  on('#backBtn', function () { travel(nav.back, nav.forward); });
  on('#forwardBtn', function () { travel(nav.forward, nav.back); });
  on('#collapseBtn', toggleSidebar);
  on('#menuBtn', function (e) { e.stopPropagation(); toggleSidebar(); });
  on('#scrim', function () { document.body.classList.remove('side-open'); });
  on('#langBtn', switchLanguage);
  on('#workspaceBtn', function (e) {
    e.stopPropagation();
    showMenu(this.getBoundingClientRect(), [
      { label: t('settings'), icon: 'settings', run: openSettings },
      { label: t('otherLanguage'), icon: 'languages', run: switchLanguage },
      { label: t('theme'), icon: state.theme === 'dark' ? 'sun' : 'moon', run: toggleTheme },
      { label: isBold() ? t('lightText') : t('boldText'), icon: 'bold', run: toggleWeight },
      { label: t('backup'), icon: 'download', run: backup },
      { label: t('restore'), icon: 'upload', run: function () { $('#importFile').click(); } },
      { label: t('trash'), icon: 'trash-2', run: openTrash }
    ]);
  });
  $('#importFile').addEventListener('change', function () {
    var file = this.files[0];
    this.value = '';
    if (!file) return;
    file.text().then(function (text) {
      var next;
      try { next = C.normalize(JSON.parse(text), sanitize); } catch (e) { next = null; }
      if (!next || !next.order.length) { toast(t('badBackup')); return; }
      confirmBox(t('confirmImport', { n: next.order.length }), function () { if (window.NoonerSafe) window.NoonerSafe.forgetAll(); state = next; histories = {}; window.I18n.apply(state.lang); nav = { back: [], forward: [] }; saveNow(); renderTemplates(); render(); });
    });
  });

  document.addEventListener('click', function (e) { if (menu && !menuEl.contains(e.target) && !e.target.closest('.handles')) closeMenu(); });

  document.addEventListener('keydown', function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyK') { e.preventDefault(); openSearch(); return; }
    if (mod && e.key === '\\') { e.preventDefault(); toggleSidebar(); return; }
    if (e.key === 'Escape' && menu) { closeMenu(); return; }
    if (menu && !e.target.closest('.content')) {
      if (e.key === 'ArrowDown') { e.preventDefault(); highlight(menu.index + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); highlight(menu.index - 1); }
      return;
    }
    if (dialog.open || !e.target.closest('#page')) return;
    if (mod && e.code === 'KeyZ') { e.preventDefault(); typingTimer = null; step(e.shiftKey ? 'redo' : 'undo'); }
    else if (mod && e.code === 'KeyY') { e.preventDefault(); step('redo'); }
  });

  window.addEventListener('pagehide', function () { if (saveTimer) saveNow(); });
  window.addEventListener('storage', function (e) {
    if (e.key !== KEY) return;
    var mine = state.currentId;
    clearTimeout(saveTimer);
    saveTimer = null;
    var before = state;
    state = load();
    if (window.NoonerSafe) window.NoonerSafe.carry(before, state);
    window.I18n.apply(state.lang);
    renderTemplates();
    if (state.pages[mine]) state.currentId = mine;
    histories = {};
    render();
  });

  function closedArrow() { return I18n.lang() === 'ar' ? 'chevron-left' : 'chevron-right'; }

  window.Nooner = {
    state: function () { return state; },
    current: current, sanitize: sanitize, saveNow: saveNow, touch: touch, moveBlock: moveBlock, undo: function () { step('undo'); },
    toast: function (m, action, run) { toast(m, action, run); }, closeMenu: function () { closeMenu(); },
    forget: function (id) { delete histories[id]; },
    openPage: function (id) { openPage(id); },
    template: function (key) { var tpl = TEMPLATES.filter(function (x) { return x.key === key; })[0]; if (tpl) fromTemplate(tpl); },
    newBoard: function () { return newBoard(); },
    toggleTheme: function () { toggleTheme(); },
    trash: function (id) { C.trashPage(state, id); save(); render(); },
    dialog: openDialog, closeDialog: function () { dialog.close(); }, search: function () { openSearch(); }, download: download, copy: copyText,
    save: save, render: render, templates: openTemplates, settings: openSettings, backup: backup, language: switchLanguage, iconOf: iconOf, titleOf: titleOf,
    addPage: function (data) { return newPage(null, data); },
    setTitle: function (text) { current().title = text; touch(); renderHeader(); renderTree(); },
    /* يستبدل الحالة بنسخة جاءت من المزامنة، ويحفظها محليًا دون إعادة إرسالها. */
    replace: function (next) {
      clearTimeout(saveTimer);
      var before = state;
      state = C.normalize(next, sanitize);
      if (window.NoonerSafe) window.NoonerSafe.carry(before, state);
      window.I18n.apply(state.lang);
      if (window.NoonerBook) window.NoonerBook.label();
      renderTemplates();
      histories = {};
      render();
      saveNow();
    }
  };

  window.Icons.fill();
  if (state.pages[location.hash.slice(1)] && C.isLive(state, location.hash.slice(1))) state.currentId = location.hash.slice(1);
  renderTemplates();
  render();
  saveNow();
})();
