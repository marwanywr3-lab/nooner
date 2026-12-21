/* منطق دفتر الخالص: بلا DOM ولا تخزين. */
(function (root) {
  'use strict';

  var TYPES = ['text', 'h1', 'h2', 'h3', 'bullet', 'number', 'todo', 'toggle', 'quote', 'callout', 'code', 'divider', 'page', 'table', 'database', 'image', 'bookmark', 'timer', 'command', 'filetree'];
  /* هذه الأنواع تحمل بياناتها في b.data بدل النص. */
  var DATA_TYPES = ['table', 'database', 'image', 'bookmark', 'timer', 'command', 'filetree'];
  var COLORS = ['', 'gray', 'red', 'green', 'blue', 'yellow-bg', 'blue-bg'];
  var MAX_INDENT = 5;
  var ICONS = ['file', 'file-text', 'book-open', 'square-check', 'circle-check', 'calendar', 'lightbulb', 'target', 'rocket', 'briefcase', 'house', 'heart', 'star', 'chart-column', 'utensils', 'plane', 'folder', 'layout-dashboard', 'terminal', 'git-branch', 'code'];
  /* أيقونات النسخة السابقة كانت رموزًا تعبيرية. */
  var OLD_ICONS = { '📄': 'file', '📝': 'file-text', '📚': 'book-open', '✅': 'square-check', '🗓️': 'calendar', '💡': 'lightbulb', '🎯': 'target', '🚀': 'rocket', '💼': 'briefcase', '🏠': 'house', '❤️': 'heart', '⭐': 'star', '📊': 'chart-column', '🍽️': 'utensils', '✈️': 'plane', '👋': 'file-text' };

  function iconName(value) {
    if (ICONS.indexOf(value) >= 0) return value;
    return Object.prototype.hasOwnProperty.call(OLD_ICONS, value) ? OLD_ICONS[value] : 'file';
  }

  var counter = 0;
  function uid() {
    counter += 1;
    return Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function textOf(html) {
    return String(html || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  }

  function newBlock(type, props) {
    var b = { id: uid(), type: TYPES.indexOf(type) >= 0 ? type : 'text', html: '', indent: 0, color: '', checked: false, open: true, pageId: '' };
    Object.keys(props || {}).forEach(function (k) { if (k in b && k !== 'id' && k !== 'type') b[k] = props[k]; });
    if (DATA_TYPES.indexOf(b.type) >= 0) b.data = props && props.data ? props.data : defaultData(b.type, props && props.names);
    return b;
  }

  /* ---------- بيانات الكتل الجديدة: جداول وقواعد بيانات وصور وروابط ومؤقّت ---------- */

  var COL_TYPES = ['text', 'select', 'number', 'date', 'check'];
  var VIEWS = ['table', 'board', 'calendar'];
  var MAX_ROWS = 1000, MAX_COLS = 12, MAX_IMG = 700000;
  var HEX = /^#[0-9a-f]{6}$/i;

  function defaultData(type, names) {
    names = names || {};
    if (type === 'table') return { h: true, rows: [['', '', ''], ['', '', ''], ['', '', '']] };
    if (type === 'image') return { src: '', w: 100, cap: '' };
    if (type === 'bookmark') return { url: '', title: '' };
    if (type === 'timer') return { m: 25 };
    if (type === 'command') return { lines: [{ c: 'npm install', d: false }] };
    if (type === 'filetree') return { text: '' };
    return {
      view: 'board',
      cols: [
        { id: 'c1', n: names.name || 'Name', t: 'text' },
        { id: 'c2', n: names.status || 'Status', t: 'select', o: names.statuses || ['To do', 'In progress', 'Done'] },
        { id: 'c3', n: names.priority || 'Priority', t: 'select', o: names.priorities || ['Low', 'Medium', 'High'] },
        { id: 'c4', n: names.due || 'Due', t: 'date' }
      ],
      rows: []
    };
  }

  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function sid(v) { return typeof v === 'string' && /^[a-z0-9]{1,40}$/i.test(v) ? v : ''; }
  function num(v, lo, hi, fallback) { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback; }
  function imageSrc(v) {
    if (typeof v !== 'string') return '';
    if (/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) && v.length <= MAX_IMG) return v;
    return /^https:\/\/[^\s"'<>]{1,1900}$/.test(v) ? v : '';
  }

  function cleanData(type, d) {
    d = d && typeof d === 'object' ? d : {};
    if (type === 'timer') return { m: Math.round(num(d.m, 1, 180, 25)) };
    if (type === 'filetree') return { text: str(d.text, 6000) };
    if (type === 'command') {
      var lines = (Array.isArray(d.lines) ? d.lines : []).slice(0, 60).map(function (l) { return { c: str(l && l.c, 500), d: !!(l && l.d === true) }; });
      return { lines: lines.length ? lines : [{ c: '', d: false }] };
    }
    if (type === 'image') return { src: imageSrc(d.src), w: Math.round(num(d.w, 10, 100, 100)), cap: str(d.cap, 300) };
    if (type === 'bookmark') return { url: /^https?:\/\/[^\s"'<>]{1,1900}$/i.test(d.url) ? d.url : '', title: str(d.title, 200) };
    if (type === 'table') {
      var rows = (Array.isArray(d.rows) ? d.rows : []).slice(0, 200).map(function (r) {
        return (Array.isArray(r) ? r : []).slice(0, 20).map(function (c) { return str(c, 2000); });
      });
      var width = Math.max(1, rows.reduce(function (m, r) { return Math.max(m, r.length); }, 0));
      rows = rows.map(function (r) { while (r.length < width) r.push(''); return r; });
      if (!rows.length) rows = defaultData('table').rows;
      return { h: d.h !== false, rows: rows };
    }
    /* database */
    var seen = {};
    var cols = (Array.isArray(d.cols) ? d.cols : []).slice(0, MAX_COLS).map(function (c) {
      c = c || {};
      var id = sid(c.id);
      if (!id || seen[id]) return null;
      seen[id] = true;
      var col = { id: id, n: str(c.n, 60), t: COL_TYPES.indexOf(c.t) >= 0 ? c.t : 'text' };
      if (col.t === 'select') col.o = (Array.isArray(c.o) ? c.o : []).slice(0, 20).map(function (o) { return str(o, 40); }).filter(Boolean);
      return col;
    }).filter(Boolean);
    if (!cols.length) cols = defaultData('database').cols;
    var out = { view: VIEWS.indexOf(d.view) >= 0 ? d.view : 'table', cols: cols, rows: [] };
    (Array.isArray(d.rows) ? d.rows : []).slice(0, MAX_ROWS).forEach(function (r) {
      if (!r || !sid(r.id) || !r.c || typeof r.c !== 'object') return;
      var cells = {};
      cols.forEach(function (col) {
        var v = Object.prototype.hasOwnProperty.call(r.c, col.id) ? r.c[col.id] : undefined;
        if (col.t === 'check') { if (v === true) cells[col.id] = true; }
        else if (typeof v === 'string' && v) cells[col.id] = v.slice(0, 500);
      });
      out.rows.push({ id: r.id, c: cells });
    });
    return out;
  }

  /* ---------- اللوح: عناصر حرة على مساحة لا نهائية ---------- */

  var SHAPES = ['sticky', 'rect', 'ellipse', 'triangle', 'diamond', 'star', 'arrow', 'line', 'text', 'image', 'draw'];
  var MAX_ITEMS = 1500;

  function cleanBoard(b) {
    b = b && typeof b === 'object' ? b : {};
    var items = [], ids = {};
    (Array.isArray(b.items) ? b.items : []).forEach(function (it) {
      if (items.length >= MAX_ITEMS || !it || typeof it !== 'object' || !sid(it.id) || ids[it.id] || SHAPES.indexOf(it.t) < 0) return;
      var o = {
        id: it.id, t: it.t,
        x: num(it.x, -100000, 100000, 0), y: num(it.y, -100000, 100000, 0),
        w: num(it.w, -100000, 100000, 160), h: num(it.h, -100000, 100000, 120),
        c: HEX.test(it.c) ? it.c : '#fde68a',
        tc: HEX.test(it.tc) ? it.tc : '',
        f: it.f !== false, z: Math.round(num(it.z, 0, 1000000, 0)), lk: it.lk === true
      };
      if (it.t === 'sticky' || it.t === 'text' || it.t === 'rect' || it.t === 'ellipse' || it.t === 'triangle' || it.t === 'diamond' || it.t === 'star') o.tx = str(it.tx, 2000);
      if (it.t === 'text') o.fs = Math.round(num(it.fs, 10, 120, 20));
      if (it.t === 'image') o.src = imageSrc(it.src);
      if (it.t === 'draw') {
        o.tool = ['pen', 'pencil', 'marker', 'highlighter', 'brush'].indexOf(it.tool) >= 0 ? it.tool : 'pen';
        o.sw = num(it.sw, 0.5, 60, 3);
        o.p = (Array.isArray(it.p) ? it.p : []).slice(0, 5000).filter(function (q) { return Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]); }).map(function (q) { return q.length > 2 && Number.isFinite(q[2]) ? [q[0], q[1], q[2]] : [q[0], q[1]]; });
        if (!o.p.length) return;
      } else {
        if (it.t !== 'line' && it.t !== 'arrow') { o.w = Math.max(20, Math.abs(o.w)); o.h = Math.max(20, Math.abs(o.h)); }
        o.sw = num(it.sw, 1, 20, 2);
      }
      ids[o.id] = true;
      items.push(o);
    });
    var conns = [];
    (Array.isArray(b.conns) ? b.conns : []).slice(0, 3000).forEach(function (c) {
      if (c && sid(c.id) && ids[c.a] && ids[c.b] && c.a !== c.b) conns.push({ id: c.id, a: c.a, b: c.b, c: HEX.test(c.c) ? c.c : '#8e8b86', ar: c.ar !== false });
    });
    return { items: items, conns: conns, vx: num(b.vx, -1000000, 1000000, 0), vy: num(b.vy, -1000000, 1000000, 0), z: num(b.z, 0.1, 4, 1) };
  }

  /* نص الكتلة أيًا كان نوعها، للبحث والعدّ والتلخيص. */
  function blockText(b) {
    if (!b.data) return textOf(b.html);
    var d = b.data;
    if (b.type === 'table') return d.rows.map(function (r) { return r.join(' | '); }).join('\n');
    if (b.type === 'database') return d.rows.map(function (r) { return d.cols.map(function (c) { return typeof r.c[c.id] === 'string' ? r.c[c.id] : ''; }).join(' | '); }).join('\n');
    if (b.type === 'bookmark') return (d.title ? d.title + ' ' : '') + d.url;
    if (b.type === 'image') return d.cap;
    if (b.type === 'filetree') return d.text;
    if (b.type === 'command') return d.lines.map(function (l) { return l.c; }).join('\n');
    return '';
  }

  function boardText(page) {
    if (!page.board) return '';
    return page.board.items.map(function (i) { return i.tx || ''; }).filter(Boolean).join('\n');
  }

  function pageText(page) {
    return page.blocks.map(blockText).filter(Boolean).join('\n') + (page.board ? '\n' + boardText(page) : '');
  }

  function defaultState() {
    return { version: 2, pages: {}, order: [], currentId: null, theme: 'dark', lang: 'en', tabs: [], flags: {} };
  }

  function createPage(state, parentId, data) {
    data = data || {};
    var now = Date.now();
    var page = {
      id: uid(), parentId: state.pages[parentId] ? parentId : null,
      title: data.title || '', icon: data.icon || 'file',
      blocks: data.blocks && data.blocks.length ? data.blocks : [newBlock('text')],
      favorite: false, trashedAt: null, createdAt: now, updatedAt: now
    };
    if (data.kind === 'board') page.board = cleanBoard(data.board);
    state.pages[page.id] = page;
    state.order.push(page.id);
    return page;
  }

  function children(state, parentId) {
    return state.order.map(function (id) { return state.pages[id]; }).filter(function (p) {
      return p && !p.trashedAt && p.parentId === (parentId || null);
    });
  }

  function descendants(state, id) {
    var out = [];
    state.order.forEach(function (childId) {
      var p = state.pages[childId];
      if (p && p.parentId === id) out = out.concat([childId], descendants(state, childId));
    });
    return out;
  }

  function breadcrumbs(state, id) {
    var trail = [];
    var seen = {};
    var p = state.pages[id];
    while (p && !seen[p.id]) {
      seen[p.id] = true;
      trail.unshift(p);
      p = state.pages[p.parentId];
    }
    return trail;
  }

  /* الصفحة حية إذا لم تكن هي أو أحد آبائها في المهملات. */
  function isLive(state, id) {
    var trail = breadcrumbs(state, id);
    return trail.length > 0 && trail.every(function (p) { return !p.trashedAt; });
  }

  function trashPage(state, id) {
    if (state.pages[id]) state.pages[id].trashedAt = Date.now();
  }

  function restorePage(state, id) {
    var p = state.pages[id];
    if (!p) return;
    p.trashedAt = null;
    if (p.parentId && !isLive(state, p.parentId)) p.parentId = null;
  }

  function deleteForever(state, id) {
    var gone = [id].concat(descendants(state, id));
    gone.forEach(function (x) { delete state.pages[x]; });
    state.order = state.order.filter(function (x) { return gone.indexOf(x) < 0; });
    if (gone.indexOf(state.currentId) >= 0) state.currentId = null;
  }

  function movePage(state, id, parentId) {
    var p = state.pages[id];
    parentId = parentId || null;
    if (!p || parentId === id || descendants(state, id).indexOf(parentId) >= 0) return false;
    if (parentId && !isLive(state, parentId)) return false;
    p.parentId = parentId;
    return true;
  }

  function cloneBlocks(blocks) {
    return blocks.map(function (b) {
      var copy = Object.assign({}, b);
      if (b.data) copy.data = JSON.parse(JSON.stringify(b.data));
      copy.id = uid();
      return copy;
    });
  }

  function duplicatePage(state, id, parentId) {
    var source = state.pages[id];
    if (!source) return null;
    var kids = children(state, id);
    var top = parentId === undefined;
    var copy = createPage(state, top ? source.parentId : parentId, {
      title: top ? (source.title || (state.lang === 'ar' ? 'بلا عنوان' : 'Untitled')) + (state.lang === 'ar' ? ' (نسخة)' : ' (copy)') : source.title,
      icon: source.icon, blocks: cloneBlocks(source.blocks)
    });
    if (source.ink) copy.ink = JSON.parse(JSON.stringify(source.ink));
    if (source.board) copy.board = JSON.parse(JSON.stringify(source.board));
    kids.forEach(function (kid) {
      var kidCopy = duplicatePage(state, kid.id, copy.id);
      copy.blocks.forEach(function (b) { if (b.type === 'page' && b.pageId === kid.id) b.pageId = kidCopy.id; });
    });
    return copy;
  }

  /* ---------- الكتل ---------- */

  /* الكتلة وما يتبعها من كتل أعمق منها. */
  function rangeEnd(blocks, index) {
    var end = index + 1;
    while (end < blocks.length && blocks[end].indent > blocks[index].indent) end++;
    return end;
  }

  function moveRange(blocks, from, to) {
    var end = rangeEnd(blocks, from);
    if (to >= from && to <= end) return blocks.slice();
    var moved = blocks.slice(from, end);
    var rest = blocks.slice(0, from).concat(blocks.slice(end));
    var at = to > from ? to - moved.length : to;
    return rest.slice(0, at).concat(moved, rest.slice(at));
  }

  function visibleBlocks(blocks) {
    var out = [];
    var hideDeeper = null;
    blocks.forEach(function (b) {
      if (hideDeeper !== null) {
        if (b.indent > hideDeeper) return;
        hideDeeper = null;
      }
      out.push(b);
      if (b.type === 'toggle' && !b.open) hideDeeper = b.indent;
    });
    return out;
  }

  function listNumber(blocks, index) {
    var n = 1;
    var level = blocks[index].indent;
    for (var i = index - 1; i >= 0; i--) {
      if (blocks[i].indent > level) continue;
      if (blocks[i].indent < level || blocks[i].type !== 'number') break;
      n++;
    }
    return n;
  }

  var SHORTCUTS = [
    [/^###\s$/, 'h3'], [/^##\s$/, 'h2'], [/^#\s$/, 'h1'], [/^[-*]\s$/, 'bullet'], [/^1[.)]\s$/, 'number'],
    [/^\[\s?\]\s$/, 'todo'], [/^>\s$/, 'toggle'], [/^"\s$/, 'quote'], [/^```$/, 'code'], [/^---$/, 'divider']
  ];

  function shortcutFor(textBeforeCaret) {
    var s = textBeforeCaret.replace(/ /g, ' ');
    for (var i = 0; i < SHORTCUTS.length; i++) if (SHORTCUTS[i][0].test(s)) return SHORTCUTS[i][1];
    return null;
  }

  /* ---------- Markdown ---------- */

  function inlineMarkdown(text) {
    var codes = [];
    var s = escapeHtml(text).replace(/`([^`]+)`/g, function (_, c) {
      codes.push(c);
      return '\u0001' + (codes.length - 1) + '\u0001';
    });
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
      .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
      .replace(/~~([^~]+)~~/g, '<s>$1</s>');
    return s.replace(/\u0001(\d+)\u0001/g, function (_, i) { return '<code>' + codes[i] + '</code>'; });
  }

  function markdownToBlocks(md) {
    var lines = String(md).replace(/\r\n?/g, '\n').split('\n');
    var blocks = [];
    var code = null;
    lines.forEach(function (line) {
      if (code !== null) {
        if (/^\s*```/.test(line)) {
          blocks.push(newBlock('code', { html: escapeHtml(code.join('\n')) }));
          code = null;
        } else code.push(line);
        return;
      }
      if (/^\s*```/.test(line)) { code = []; return; }
      if (!line.trim()) return;
      var indent = Math.min(MAX_INDENT, Math.floor(line.match(/^\s*/)[0].replace(/\t/g, '  ').length / 2));
      var s = line.trim();
      var m;
      var add = function (type, content, extra) {
        blocks.push(newBlock(type, Object.assign({ html: inlineMarkdown(content), indent: indent }, extra)));
      };
      if (/^(---|\*\*\*|___)$/.test(s)) blocks.push(newBlock('divider'));
      else if ((m = s.match(/^(#{1,6})\s+(.*)$/))) add('h' + Math.min(3, m[1].length), m[2]);
      else if ((m = s.match(/^(?:[-*+]\s+)?\[([ xX]?)\]\s+(.*)$/))) add('todo', m[2], { checked: /x/i.test(m[1]) });
      else if ((m = s.match(/^[-*+•]\s+(.*)$/))) add('bullet', m[1]);
      else if ((m = s.match(/^\d+[.)]\s+(.*)$/))) add('number', m[1]);
      else if ((m = s.match(/^>\s?(.*)$/))) add('quote', m[1]);
      else add('text', s);
    });
    if (code !== null) blocks.push(newBlock('code', { html: escapeHtml(code.join('\n')) }));
    return blocks;
  }

  function inlineToMarkdown(html) {
    var s = String(html || '')
      .replace(/<code>([\s\S]*?)<\/code>/g, '`$1`')
      .replace(/<b>([\s\S]*?)<\/b>/g, '**$1**')
      .replace(/<i>([\s\S]*?)<\/i>/g, '*$1*')
      .replace(/<s>([\s\S]*?)<\/s>/g, '~~$1~~')
      .replace(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, '[$2]($1)');
    return textOf(s);
  }

  function mdTable(head, rows) {
    var cell = function (v) { return String(v || '').replace(/\|/g, '\\|').replace(/\n/g, ' '); };
    var line = function (r) { return '| ' + r.map(cell).join(' | ') + ' |'; };
    return [line(head), line(head.map(function () { return '---'; }))].concat(rows.map(line)).join('\n');
  }

  function blocksToMarkdown(blocks, titleOf, pageWord) {
    return blocks.map(function (b, i) {
      var pad = new Array(b.indent + 1).join('  ');
      var text = inlineToMarkdown(b.html);
      switch (b.type) {
        case 'h1': return '# ' + text;
        case 'h2': return '## ' + text;
        case 'h3': return '### ' + text;
        case 'bullet': case 'toggle': return pad + '- ' + text;
        case 'number': return pad + listNumber(blocks, i) + '. ' + text;
        case 'todo': return pad + '- [' + (b.checked ? 'x' : ' ') + '] ' + text;
        case 'quote': case 'callout': return pad + '> ' + text;
        case 'code': return '```\n' + textOf(b.html) + '\n```';
        case 'divider': return '---';
        case 'table': return mdTable(b.data.rows[0], b.data.rows.slice(1));
        case 'database': return mdTable(b.data.cols.map(function (c) { return c.n; }), b.data.rows.map(function (r) {
          return b.data.cols.map(function (c) { return c.t === 'check' ? (r.c[c.id] ? 'x' : '') : r.c[c.id] || ''; });
        }));
        case 'image': return b.data.src && b.data.src.indexOf('https:') === 0 ? '![' + b.data.cap + '](' + b.data.src + ')' : '[' + (b.data.cap || 'image') + ']';
        case 'bookmark': return b.data.url ? '[' + (b.data.title || b.data.url) + '](' + b.data.url + ')' : '';
        case 'timer': return '';
        case 'filetree': return '```\n' + b.data.text + '\n```';
        case 'command': return '```sh\n' + b.data.lines.map(function (l) { return '$ ' + l.c; }).join('\n') + '\n```';
        case 'page': return pad + '→ ' + ((titleOf && titleOf(b.pageId)) || pageWord || 'Page');
        default: return pad + text;
      }
    }).join('\n\n');
  }

  /* ---------- البحث ---------- */

  function fold(s) {
    return String(s).toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  }

  function search(state, query) {
    var q = fold(query.trim());
    var live = state.order.filter(function (id) { return isLive(state, id); }).map(function (id) { return state.pages[id]; });
    if (!q) return live.sort(function (a, b) { return b.updatedAt - a.updatedAt; }).slice(0, 8)
      .map(function (p) { return { page: p, snippet: '' }; });
    var out = [];
    live.forEach(function (p) {
      var inTitle = fold(p.title).indexOf(q) >= 0;
      var hit = p.blocks.map(blockText).concat(p.board ? p.board.items.map(function (i) { return i.tx || ''; }) : []).filter(function (t) { return fold(t).indexOf(q) >= 0; })[0];
      if (inTitle || hit) out.push({ page: p, snippet: (hit || '').slice(0, 90), rank: inTitle ? 0 : 1 });
    });
    return out.sort(function (a, b) { return a.rank - b.rank; });
  }

  function stats(blocks) {
    var text = blocks.map(blockText).join(' ').trim();
    return { words: text ? text.split(/\s+/).length : 0, chars: text.replace(/\n/g, '').length };
  }

  /* ---------- التحقق من البيانات المحفوظة أو المستوردة ---------- */

  /* الرسم الحر: مصفوفة خطوط، كل خط {t: أداة، c: لون، w: سماكة، p: [[x,y] أو [x,y,سماكة]]}. نتحقق ونحدّ الحجم. */
  var INK_TOOLS = ['pen', 'pencil', 'marker', 'highlighter', 'brush'];
  var MAX_STROKES = 3000, MAX_POINTS = 5000;

  function cleanInk(value) {
    if (!Array.isArray(value)) return null;
    var out = [];
    for (var i = 0; i < value.length && out.length < MAX_STROKES; i++) {
      var s = value[i];
      if (!s || typeof s !== 'object' || !Array.isArray(s.p)) continue;
      var pts = [];
      for (var j = 0; j < s.p.length && pts.length < MAX_POINTS; j++) {
        var q = s.p[j];
        if (!Array.isArray(q) || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) continue;
        pts.push(q.length > 2 && Number.isFinite(q[2]) ? [q[0], q[1], q[2]] : [q[0], q[1]]);
      }
      if (!pts.length) continue;
      out.push({
        t: INK_TOOLS.indexOf(s.t) >= 0 ? s.t : 'pen',
        c: typeof s.c === 'string' && /^#[0-9a-f]{6}$/i.test(s.c) ? s.c : '#f0efed',
        w: Math.min(60, Math.max(0.5, Number(s.w) || 3)),
        p: pts
      });
    }
    return out.length ? out : null;
  }

  function normalize(raw, clean) {
    var state = defaultState();
    if (!raw || typeof raw !== 'object' || !raw.pages || typeof raw.pages !== 'object') return state;
    clean = clean || function (h) { return h; };
    var safeId = function (v) { return typeof v === 'string' && /^[a-z0-9]{1,40}$/i.test(v) ? v : ''; };
    var ids = Array.isArray(raw.order) ? raw.order.slice() : [];
    Object.keys(raw.pages).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids.forEach(function (id) {
      var p = Object.prototype.hasOwnProperty.call(raw.pages, id) ? raw.pages[id] : null;
      if (!p || !safeId(id) || state.pages[id] || id === '__proto__') return;
      var blocks = (Array.isArray(p.blocks) ? p.blocks : []).filter(Boolean).map(function (b) {
        var out = newBlock(b.type, {
          html: typeof b.html === 'string' ? clean(b.html, b.type) : '',
          indent: Math.min(MAX_INDENT, Math.max(0, parseInt(b.indent, 10) || 0)),
          color: COLORS.indexOf(b.color) >= 0 ? b.color : '',
          checked: b.checked === true, open: b.open !== false, pageId: safeId(b.pageId)
        });
        if (DATA_TYPES.indexOf(out.type) >= 0) out.data = cleanData(out.type, b.data);
        if (safeId(b.id)) out.id = b.id;
        return out;
      });
      state.pages[id] = {
        id: id, parentId: safeId(p.parentId) || null,
        title: typeof p.title === 'string' ? p.title.slice(0, 300) : '',
        icon: iconName(p.icon),
        blocks: blocks.length ? blocks : [newBlock('text')],
        favorite: p.favorite === true, trashedAt: Number(p.trashedAt) || null,
        createdAt: Number(p.createdAt) || Date.now(), updatedAt: Number(p.updatedAt) || Date.now()
      };
      var ink = cleanInk(p.ink);
      if (ink) state.pages[id].ink = ink;
      if (p.board && typeof p.board === 'object') state.pages[id].board = cleanBoard(p.board);
      state.order.push(id);
    });
    /* يقطع الآباء المفقودين والحلقات. */
    state.order.forEach(function (id) {
      var seen = {};
      var p = state.pages[id];
      seen[id] = true;
      while (p.parentId) {
        var parent = state.pages[p.parentId];
        if (!parent || seen[parent.id]) { p.parentId = null; break; }
        seen[parent.id] = true;
        p = parent;
      }
    });
    state.currentId = state.pages[raw.currentId] ? raw.currentId : null;
    /* من النسخة 1 ننتقل إلى الداكن، وهو الافتراضي الجديد. */
    state.theme = raw.version >= 2 && raw.theme === 'light' ? 'light' : 'dark';
    state.tabs = (Array.isArray(raw.tabs) ? raw.tabs : []).filter(function (id, i, all) { return safeId(id) && state.pages[id] && all.indexOf(id) === i; });
    var flags = raw.flags || {};
    state.flags = { backedUp: flags.backedUp === true, hideStart: flags.hideStart === true };
    state.lang = raw.lang === 'ar' ? 'ar' : 'en';
    return state;
  }

  /* ---------- التراجع ---------- */

  function createHistory(limit) {
    var past = [], future = [];
    return {
      push: function (snapshot) {
        if (past[past.length - 1] === snapshot) return;
        past.push(snapshot);
        if (past.length > (limit || 100)) past.shift();
        future = [];
      },
      undo: function (current) {
        var prev = past.pop();
        while (prev === current) prev = past.pop();
        if (prev === undefined) return null;
        future.push(current);
        return prev;
      },
      redo: function (current) {
        var next = future.pop();
        if (next === undefined) return null;
        past.push(current);
        return next;
      }
    };
  }

  var api = {
    TYPES: TYPES, ICONS: ICONS, COLORS: COLORS, MAX_INDENT: MAX_INDENT, uid: uid, escapeHtml: escapeHtml, textOf: textOf,
    newBlock: newBlock, defaultState: defaultState, createPage: createPage, children: children,
    descendants: descendants, breadcrumbs: breadcrumbs, isLive: isLive, trashPage: trashPage,
    restorePage: restorePage, deleteForever: deleteForever, movePage: movePage, cloneBlocks: cloneBlocks,
    duplicatePage: duplicatePage, rangeEnd: rangeEnd, moveRange: moveRange, visibleBlocks: visibleBlocks,
    listNumber: listNumber, shortcutFor: shortcutFor, inlineMarkdown: inlineMarkdown,
    markdownToBlocks: markdownToBlocks, blocksToMarkdown: blocksToMarkdown, fold: fold, search: search,
    stats: stats, normalize: normalize, createHistory: createHistory,
    DATA_TYPES: DATA_TYPES, defaultData: defaultData, cleanData: cleanData, cleanBoard: cleanBoard,
    blockText: blockText, boardText: boardText, pageText: pageText
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(this);
