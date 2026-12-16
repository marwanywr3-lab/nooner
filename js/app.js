/* واجهة دفتر: الصفحات والمحرر. */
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
  var dragId = null;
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
  window.I18n.apply(state.lang);

  function seedBlocks() { return C.markdownToBlocks(t('seed')); }

  function seed() {
    var page = C.createPage(state, null, { title: t('seedTitle'), icon: '👋', blocks: seedBlocks() });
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
      localStorage.setItem(KEY, JSON.stringify(state));
      $('#saveState').textContent = t('saved');
      saveFailed = false;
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
    save();
  }

  var toastTimer;
  function toast(message) {
    var t = $('#toast');
    t.textContent = message;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3500);
  }

  function el(tag, props, kids) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') node.textContent = props[k];
      else if (k === 'class') node.className = props[k];
      else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), props[k]);
      else node.setAttribute(k, props[k]);
    });
    if (tag === 'button' && !node.hasAttribute('type')) node.type = 'button';
    (kids || []).forEach(function (kid) { node.appendChild(kid); });
    return node;
  }

  function titleOf(page) { return page.title || t('untitled'); }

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

    function renderBlocks(focusId, offset) {
    var page = current();
    var blocks = page.blocks;
    blocksEl.textContent = '';
    C.visibleBlocks(blocks).forEach(function (b) {
      var index = blocks.indexOf(b);
      var row = el('div', { class: 'block' + (b.color ? ' c-' + b.color : '') + (b.checked ? ' checked' : ''), 'data-id': b.id, 'data-type': b.type });
      row.style.marginInlineStart = (b.indent * 26) + 'px';
      var plus = el('button', { 'aria-label': t('addBlock'), text: '+', onclick: function () { addBelow(b.id); } });
      var grip = el('button', { 'aria-label': t('blockOptions'), text: '⋮⋮', draggable: 'true', onclick: function () { blockMenu(b.id, grip); } });
      grip.addEventListener('dragstart', function (e) { dragId = b.id; e.dataTransfer.setData('text/plain', ''); e.dataTransfer.effectAllowed = 'move'; });
      grip.addEventListener('dragend', clearDrop);
      row.appendChild(el('div', { class: 'handles', contenteditable: 'false' }, [plus, grip]));

      if (b.type === 'bullet') row.appendChild(el('span', { class: 'marker', text: '•' }));
      if (b.type === 'number') row.appendChild(el('span', { class: 'marker', text: C.listNumber(blocks, index) + '.' }));
      if (b.type === 'callout') row.appendChild(el('span', { class: 'marker', text: '💡' }));
      if (b.type === 'toggle') row.appendChild(el('button', { class: 'marker', 'aria-expanded': String(b.open), 'aria-label': t('foldUnfold'), text: b.open ? '▾' : closedArrow(), onclick: function () { b.open = !b.open; touch(); renderBlocks(); } }));
      if (b.type === 'todo') {
        var check = el('input', { type: 'checkbox', 'aria-label': t('completeTask') });
        check.checked = b.checked;
        check.addEventListener('change', function () { remember(); b.checked = check.checked; touch(); renderBlocks(); });
        row.appendChild(check);
      }

      if (b.type === 'divider') {
        row.appendChild(el('hr'));
      } else if (b.type === 'page') {
        var target = state.pages[b.pageId];
        var live = target && C.isLive(state, b.pageId);
        row.appendChild(el('button', { class: 'page-link', text: live ? target.icon + ' ' + titleOf(target) : t('deletedPage'), onclick: function () { if (live) openPage(b.pageId); } }));
      } else {
        var content = el('div', { class: 'content', contenteditable: b.type === 'code' ? 'plaintext-only' : 'true', dir: b.type === 'code' ? 'ltr' : 'auto', role: 'textbox', 'aria-multiline': 'true', 'data-placeholder': t('ph_' + b.type) });
        content.innerHTML = sanitize(b.html, b.type);
        row.appendChild(content);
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
    $('#pageIcon').textContent = page.icon;
    document.title = titleOf(page) + ' · ' + t('docSuffix');
    var crumbs = $('#crumbs');
    crumbs.textContent = '';
    C.breadcrumbs(state, page.id).forEach(function (p, i) {
      if (i) crumbs.appendChild(document.createTextNode(' / '));
      crumbs.appendChild(el('button', { text: p.icon + ' ' + titleOf(p), onclick: function () { openPage(p.id); } }));
    });
  }

  function pageRow(page, depth, withKids) {
    var kids = C.children(state, page.id);
    var open = !!expanded[page.id];
    var row = el('div', { class: 'row' + (page.id === state.currentId ? ' current' : '') });
    row.style.paddingInlineStart = (depth * 14) + 'px';
    row.appendChild(el('button', { class: 'twisty', 'aria-label': t('showSubpages'), text: withKids && kids.length ? (open ? '▾' : closedArrow()) : '·', onclick: function () { expanded[page.id] = !open; renderTree(); } }));
    row.appendChild(el('button', { class: 'name', text: page.icon + ' ' + titleOf(page), onclick: function () { openPage(page.id); } }));
    if (withKids) row.appendChild(el('button', { class: 'add', 'aria-label': t('subpageIn') + ' ' + titleOf(page), text: '+', onclick: function () { newPage(page.id); } }));
    var out = [row];
    if (withKids && open) kids.forEach(function (kid) { out = out.concat(pageRow(kid, depth + 1, true)); });
    return out;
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
  }

  function render() {
    ensureCurrent();
    document.documentElement.dataset.theme = state.theme;
    C.breadcrumbs(state, state.currentId).slice(0, -1).forEach(function (p) { expanded[p.id] = true; });
    renderHeader();
    renderTree();
    renderBlocks();
  }

  function openPage(id) {
    closeMenu();
    state.currentId = id;
    document.body.classList.remove('side-open');
    save();
    render();
    $('#page').scrollTop = 0;
    document.dispatchEvent(new CustomEvent('nooner:page'));
  }

  function newPage(parentId, data) {
    var page = C.createPage(state, parentId, data);
    if (parentId) {
      state.pages[parentId].blocks.push(C.newBlock('page', { pageId: page.id }));
      expanded[parentId] = true;
    }
    openPage(page.id);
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
    remember();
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
      var btn = el('button', { role: 'menuitem', text: entry.label, class: entry.danger ? 'danger' : '' });
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
      btn.addEventListener('click', function (e) { e.stopPropagation(); var keep = slash; closeMenu(); entry.run(keep); });
      menuEl.appendChild(btn);
      items.push({ node: btn, run: entry.run });
    });
    menuEl.hidden = false;
    var w = menuEl.offsetWidth, h = menuEl.offsetHeight;
    var start = I18n.lang() === 'ar' ? anchorRect.right - w : anchorRect.left;
    var left = Math.min(innerWidth - w - 8, Math.max(8, start));
    var top = anchorRect.bottom + 4;
    if (top + h > innerHeight - 8) top = Math.max(8, anchorRect.top - h - 4);
    menuEl.style.left = left + 'px';
    menuEl.style.top = top + 'px';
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
    ['code', 'code كود'], ['divider', 'divider line فاصل'], ['page', 'page صفحة']
  ];

  function openSlash(blockId, node, fromButton) {
    var before = textBeforeCaret(node);
    var query = fromButton ? '' : before.slice(before.lastIndexOf('/') + 1);
    var q = C.fold(query);
    var entries = KINDS.filter(function (k) { return C.fold(t('k_' + k[0]) + ' ' + k[1]).indexOf(q) >= 0; }).map(function (k) {
      return { label: t('k_' + k[0]), run: function (s) { applySlash(s, k[0]); } };
    });
    if (C.fold('ذكاء اصطناعي ask ai').indexOf(q) >= 0) {
      entries.push({ label: t('askAiLong'), run: function (s) { stripSlash(s); document.dispatchEvent(new CustomEvent('nooner:ai', { detail: { blockId: s.blockId } })); } });
    }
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
      if (type === 'divider' || type === 'page') {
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
      { label: t('askAiLong'), run: function () { document.dispatchEvent(new CustomEvent('nooner:ai', { detail: { blockId: id } })); } },
      { label: t('duplicate'), run: function () { var i = indexOf(id); var end = C.rangeEnd(current().blocks, i); var copies = C.cloneBlocks(current().blocks.slice(i, end)).filter(function (x) { return x.type !== 'page'; }); if (copies.length) insertBlocks(end, copies); } },
      { label: t('moveUp'), run: function () { shift(id, -1); } },
      { label: t('moveDown'), run: function () { shift(id, 1); } },
      { label: t('indent'), run: function () { indent(id, 1); } },
      { label: t('outdent'), run: function () { indent(id, -1); } },
      { label: t('delete'), danger: true, run: function () { removeRange(id); } }
    ];
    if (b.type !== 'divider' && b.type !== 'page') {
      entries.push({ group: t('turnInto') });
      KINDS.filter(function (k) { return k[0] !== b.type && k[0] !== 'divider'; }).forEach(function (k) {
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
    if (e.data === '/' && /(^|\s)\/$/.test(before)) openSlash(f.id, f.node);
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
      return;
    }

    if (e.key === 'Backspace' && getSelection().isCollapsed && textBeforeCaret(f.node) === '') {
      if (b.type !== 'text') { e.preventDefault(); turnInto(f.id, 'text'); return; }
      if (b.indent) { e.preventDefault(); indent(f.id, -1); return; }
      e.preventDefault();
      if (i === 0) return;
      var prev = current().blocks[i - 1];
      var visible = C.visibleBlocks(current().blocks);
      if (visible.indexOf(prev) < 0) return;
      if (prev.type === 'divider') { remember(); current().blocks.splice(i - 1, 1); touch(); renderBlocks(b.id, 0); return; }
      if (prev.type === 'page') { if (!C.textOf(b.html)) removeRange(b.id); return; }
      remember();
      var offset = C.textOf(prev.html).replace(/\n/g, '').length;
      prev.html = sanitize(prev.html + b.html, prev.type);
      current().blocks.splice(i, 1);
      touch();
      renderBlocks(prev.id, offset);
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
    Array.prototype.forEach.call(blocksEl.children, function (n) { n.classList.remove('drop-before', 'drop-after'); });
  }

  function dropTarget(e) {
    var row = e.target.closest && e.target.closest('.block');
    if (!row || !dragId) return null;
    var box = row.getBoundingClientRect();
    return { row: row, after: e.clientY > box.top + box.height / 2 };
  }

  blocksEl.addEventListener('dragover', function (e) {
    var t = dropTarget(e);
    if (!dragId) return;
    e.preventDefault();
    clearDrop();
    if (t) t.row.classList.add(t.after ? 'drop-after' : 'drop-before');
  });

  blocksEl.addEventListener('drop', function (e) {
    if (!dragId) return;
    e.preventDefault();
    var t = dropTarget(e);
    if (t) moveBlock(dragId, t.row.dataset.id, t.after);
    dragId = null;
    clearDrop();
  });
  document.addEventListener('dragend', function () { dragId = null; });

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
    if (cmd === 'ai') {
      toolbar.hidden = true;
      document.dispatchEvent(new CustomEvent('nooner:ai', { detail: { blockId: f.id, selection: sel.toString(), range: savedRange } }));
      return;
    }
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

  function openSearch() {
    var input = el('input', { type: 'search', placeholder: t('searchPlaceholder'), 'aria-label': t('search') });
    var list = el('div', { class: 'list' });
    var index = 0, results = [];
    var go = function (r) { dialog.close(); openPage(r.page.id); };
    var draw = function () {
      list.textContent = '';
      results.forEach(function (r, i) {
        list.appendChild(el('button', { class: i === index ? 'active' : '', text: r.page.icon + ' ' + titleOf(r.page) + (r.snippet ? ' — ' + r.snippet : ''), onclick: function () { go(r); } }));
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
    openDialog(t('search'), [input, list]);
    run();
    input.focus();
  }

  function openTrash() {
    var list = el('div', { class: 'list' });
    var trashed = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return p.trashedAt; });
    trashed.forEach(function (p) {
      list.appendChild(el('div', { class: 'row' }, [
        el('span', { class: 'name', text: p.icon + ' ' + titleOf(p) }),
        el('button', { class: 'btn', text: t('restoreOne'), onclick: function () { C.restorePage(state, p.id); save(); openPage(p.id); dialog.close(); } }),
        el('button', { class: 'btn danger', text: t('deleteForever'), onclick: function () {
          confirmBox(t('confirmDelete', { name: titleOf(p) }), function () { C.deleteForever(state, p.id); save(); render(); openTrash(); });
        } })
      ]));
    });
    if (!trashed.length) list.appendChild(el('p', { class: 'muted', text: t('trashEmpty') }));
    openDialog(t('trash'), [list]);
  }

  var TEMPLATES = [
    { key: 't_meeting', icon: '🗓️' }, { key: 't_week', icon: '✅' }, { key: 't_study', icon: '📚' }
  ];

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
      list.appendChild(el('button', { text: tpl.icon + ' ' + t(tpl.key), onclick: function () { dialog.close(); newPage(null, { title: t(tpl.key), icon: tpl.icon, blocks: templateBlocks(t(tpl.key + 'Body')) }); } }));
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

  $('#pageMenuBtn').addEventListener('click', function (e) {
    e.stopPropagation();
    var page = current();
    showMenu(this.getBoundingClientRect(), [
      { label: page.favorite ? t('favRemove') : t('favAdd'), run: function () { page.favorite = !page.favorite; touch(); renderTree(); } },
      { label: t('duplicatePage'), run: function () { var copy = C.duplicatePage(state, page.id); openPage(copy.id); } },
      { label: t('moveTo'), run: function () {
        var list = el('div', { class: 'list' });
        var blocked = [page.id].concat(C.descendants(state, page.id));
        [{ id: null, icon: '🏠', title: t('topLevel') }].concat(state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return C.isLive(state, p.id) && blocked.indexOf(p.id) < 0; })).forEach(function (p) {
          list.appendChild(el('button', { text: p.icon + ' ' + titleOf(p), onclick: function () {
            var old = state.pages[page.parentId];
            if (C.movePage(state, page.id, p.id)) {
              if (old) old.blocks = old.blocks.filter(function (b) { return b.pageId !== page.id; });
              if (old && !old.blocks.length) old.blocks.push(C.newBlock('text'));
              if (p.id) state.pages[p.id].blocks.push(C.newBlock('page', { pageId: page.id }));
              histories = {};
              save(); render();
            }
            dialog.close();
          } }));
        });
        openDialog(t('moveDialog'), [list]);
      } },
      { label: t('exportMd'), run: function () { download(titleOf(page).replace(/[\\/:*?"<>|]/g, '-') + '.md', pageMarkdown(), 'text/markdown;charset=utf-8'); } },
      { label: t('toTrash'), danger: true, run: function () { C.trashPage(state, page.id); state.currentId = page.parentId; save(); render(); toast(t('movedToTrash')); } }
    ]);
  });

  $('#pageIcon').addEventListener('click', function (e) {
    e.stopPropagation();
    showMenu(this.getBoundingClientRect(), ['📄', '📝', '📚', '✅', '🗓️', '💡', '🎯', '🚀', '💼', '🏠', '❤️', '⭐', '📊', '🍽️', '✈️'].map(function (icon) {
      return { label: icon, run: function () { current().icon = icon; touch(); renderHeader(); renderTree(); } };
    }));
  });

  $('#newPageBtn').addEventListener('click', function () { newPage(null); });
  $('#searchBtn').addEventListener('click', openSearch);
  $('#templatesBtn').addEventListener('click', openTemplates);
  $('#trashBtn').addEventListener('click', openTrash);
  $('#themeBtn').addEventListener('click', function () { state.theme = state.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = state.theme; save(); });
  $('#menuBtn').addEventListener('click', function (e) { e.stopPropagation(); document.body.classList.toggle('side-open'); });
  $('#main').addEventListener('click', function () { document.body.classList.remove('side-open'); });
  $('#backupBtn').addEventListener('click', function () { saveNow(); download('nooner-backup.json', JSON.stringify(state), 'application/json'); });
  $('#restoreBtn').addEventListener('click', function () { $('#importFile').click(); });
  $('#importFile').addEventListener('change', function () {
    var file = this.files[0];
    this.value = '';
    if (!file) return;
    file.text().then(function (text) {
      var next;
      try { next = C.normalize(JSON.parse(text), sanitize); } catch (e) { next = null; }
      if (!next || !next.order.length) { toast(t('badBackup')); return; }
      confirmBox(t('confirmImport', { n: next.order.length }), function () { state = next; histories = {}; window.I18n.apply(state.lang); saveNow(); render(); });
    });
  });

  document.addEventListener('click', function (e) { if (menu && !menuEl.contains(e.target) && !e.target.closest('.handles')) closeMenu(); });

  document.addEventListener('keydown', function (e) {
    var mod = e.ctrlKey || e.metaKey;
    if (mod && e.code === 'KeyK') { e.preventDefault(); openSearch(); return; }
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
    state = load();
    window.I18n.apply(state.lang);
    if (state.pages[mine]) state.currentId = mine;
    histories = {};
    render();
  });

  function closedArrow() { return I18n.lang() === 'ar' ? '◂' : '▸'; }

  /* تبديل اللغة. صفحة البداية غير المعدلة تُترجم معها. */
  $('#langBtn').addEventListener('click', function () {
    var plain = function (blocks) { return C.blocksToMarkdown(blocks); };
    var seeds = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) {
      return p.title === t('seedTitle') && plain(p.blocks) === plain(seedBlocks());
    });
    state.lang = state.lang === 'ar' ? 'en' : 'ar';
    window.I18n.apply(state.lang);
    seeds.forEach(function (p) { p.title = t('seedTitle'); p.blocks = seedBlocks(); delete histories[p.id]; });
    saveNow();
    closeMenu();
    $('#title').textContent = current().title;
    render();
    document.dispatchEvent(new CustomEvent('nooner:page'));
  });

  window.Nooner = {
    state: function () { return state; },
    current: current, indexOf: indexOf, sanitize: sanitize, saveNow: saveNow, save: save, toast: toast,
    markdown: pageMarkdown, moveBlock: moveBlock, undo: function () { step('undo'); },
    /* يدرج كتلًا بعد كتلة، أو يستبدل نطاقًا. يمكن التراجع عنه. */
    apply: function (blocks, afterId, replaceIds) {
      var list = current().blocks;
      remember();
      var at = afterId && indexOf(afterId) >= 0 ? C.rangeEnd(list, indexOf(afterId)) : list.length;
      if (replaceIds && replaceIds.length) {
        at = indexOf(replaceIds[0]);
        current().blocks = list = list.filter(function (b) { return b.type === 'page' || replaceIds.indexOf(b.id) < 0; });
        if (at < 0) at = list.length;
      }
      Array.prototype.splice.apply(list, [at, 0].concat(blocks));
      touch();
      renderBlocks();
    },
    replaceBlockHtml: function (id, html) {
      var b = current().blocks[indexOf(id)];
      if (!b) return;
      remember();
      b.html = sanitize(html, b.type);
      touch();
      renderBlocks();
    }
  };

  render();
  saveNow();
})();
