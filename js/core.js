/* منطق دفتر الخالص: بلا DOM ولا تخزين. */
(function (root) {
  'use strict';

  var TYPES = ['text', 'h1', 'h2', 'h3', 'bullet', 'number', 'todo', 'toggle', 'quote', 'callout', 'code', 'divider', 'page', 'table', 'database', 'image', 'bookmark', 'timer', 'command', 'filetree', 'video', 'math', 'tabs'];
  /* هذه الأنواع تحمل بياناتها في b.data بدل النص. */
  var DATA_TYPES = ['table', 'database', 'image', 'bookmark', 'timer', 'command', 'filetree', 'video', 'math', 'tabs'];
  var COLORS = ['', 'gray', 'red', 'green', 'blue', 'yellow-bg', 'blue-bg'];
  var MAX_INDENT = 5;
  var ICONS = ['file', 'inbox', 'file-text', 'book-open', 'square-check', 'circle-check', 'calendar', 'lightbulb', 'target', 'rocket', 'briefcase', 'house', 'heart', 'star', 'chart-column', 'utensils', 'plane', 'folder', 'layout-dashboard', 'terminal', 'git-branch', 'code'];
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
    if (b.type === 'todo') copyDue(b, props || {});
    return b;
  }

  /* موعد المهمة: لا نقبل إلا تاريخًا حقيقيًا، والوقت والتكرار لا معنى لهما بلا تاريخ. */
  function isDay(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
    var p = v.split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]);
    return p[0] > 1900 && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
  }
  function copyDue(b, from) {
    if (!isDay(from.due)) return;
    b.due = from.due;
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(from.time)) b.time = from.time;
    if (['day', 'week', 'month', 'year'].indexOf(from.rep) >= 0) b.rep = from.rep;
    if (from.mday > 28 && from.mday <= 31) b.mday = Math.floor(from.mday);
  }
  var REP_WORDS = { day: 'daily', week: 'weekly', month: 'monthly', year: 'yearly' };
  var DUE_RE = /\s*@due\((\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?(?:\s+(daily|weekly|monthly|yearly))?\)/;
  function dueText(b) { return b.due ? ' @due(' + b.due + (b.time ? ' ' + b.time : '') + (b.rep ? ' ' + REP_WORDS[b.rep] : '') + ')' : ''; }
  function readDue(text) {
    var m = text.match(DUE_RE);
    if (!m || !isDay(m[1])) return { text: text };
    return { text: text.replace(DUE_RE, '').trim(), due: m[1], time: m[2] ? ('0' + m[2]).slice(-5) : '', rep: Object.keys(REP_WORDS).filter(function (k) { return REP_WORDS[k] === m[3]; })[0] || '' };
  }

  /* ---------- بيانات الكتل الجديدة: جداول وقواعد بيانات وصور وروابط ومؤقّت ---------- */

  var COL_TYPES = ['text', 'select', 'number', 'date', 'check'];
  var VIEWS = ['table', 'board', 'calendar', 'form'];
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
    if (type === 'video') return { url: '' };
    if (type === 'math') return { tex: '' };
    if (type === 'tabs') return { tabs: [{ n: '1', x: '' }, { n: '2', x: '' }] };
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

  /* يحوّل رابط يوتيوب أو فيميو إلى رابط تضمين آمن، أو يرجع '' لأي رابط آخر. */
  function videoEmbed(url) {
    var u = String(url || '').trim(), m;
    if ((m = u.match(/^https:\/\/(?:www\.|m\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})/))) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    if ((m = u.match(/^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})/))) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    if ((m = u.match(/^https:\/\/(?:www\.)?youtube\.com\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/))) return 'https://www.youtube-nocookie.com/embed/' + m[1];
    if ((m = u.match(/^https:\/\/(?:www\.)?vimeo\.com\/(\d{5,12})/))) return 'https://player.vimeo.com/video/' + m[1];
    return '';
  }

  function cleanData(type, d) {
    d = d && typeof d === 'object' ? d : {};
    if (type === 'timer') return { m: Math.round(num(d.m, 1, 180, 25)) };
    if (type === 'filetree') return { text: str(d.text, 6000) };
    if (type === 'math') return { tex: str(d.tex, 2000) };
    if (type === 'tabs') {
      var tabs = (Array.isArray(d.tabs) ? d.tabs : []).slice(0, 10).map(function (x) { return { n: str(x && x.n, 60), x: str(x && x.x, 8000) }; });
      return { tabs: tabs.length ? tabs : [{ n: '1', x: '' }] };
    }
    if (type === 'video') return { url: videoEmbed(d.url) ? String(d.url).trim().slice(0, 300) : '' };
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
  /* ---------- الدفتر: أوراق مرتبة، كل ورقة صفحة من ملف PDF أو ورقة فارغة. الكتابة والملفات محفوظة خارج الصفحة (bookstore.js) ---------- */

  var PAPERS = ['blank', 'lined', 'grid', 'dots'];
  function cleanBook(b) {
    b = b && typeof b === 'object' ? b : {};
    var files = [], sheets = [], ids = {};
    (Array.isArray(b.f) ? b.f : []).slice(0, 300).forEach(function (f) {
      if (f && sid(f.id) && !ids[f.id]) { ids[f.id] = 1; files.push({ id: f.id, n: str(f.n, 200), p: Math.round(num(f.p, 1, 10000, 1)) }); }
    });
    (Array.isArray(b.s) ? b.s : []).slice(0, 10000).forEach(function (x) {
      if (!x || !sid(x.id) || ids[x.id]) return;
      var o = { id: x.id, w: num(x.w, 50, 6000, 595), h: num(x.h, 50, 6000, 842) };
      if (sid(x.f) && ids[x.f] === 1) { o.f = x.f; o.n = Math.round(num(x.n, 1, 10000, 1)); } else o.k = PAPERS.indexOf(x.k) >= 0 ? x.k : 'blank';
      if (x.m === true) o.m = true;
      ids[x.id] = 2;
      sheets.push(o);
    });
    if (!sheets.length) sheets.push({ id: uid(), w: 595, h: 842, k: 'lined' });
    return { f: files, s: sheets };
  }

  function blockText(b) {
    if (!b.data) return textOf(b.html);
    var d = b.data;
    if (b.type === 'table') return d.rows.map(function (r) { return r.join(' | '); }).join('\n');
    if (b.type === 'database') return d.rows.map(function (r) { return d.cols.map(function (c) { return typeof r.c[c.id] === 'string' ? r.c[c.id] : ''; }).join(' | '); }).join('\n');
    if (b.type === 'bookmark') return (d.title ? d.title + ' ' : '') + d.url;
    if (b.type === 'image') return d.cap;
    if (b.type === 'filetree') return d.text;
    if (b.type === 'video') return d.url;
    if (b.type === 'math') return d.tex;
    if (b.type === 'tabs') return d.tabs.map(function (x) { return x.n + '\n' + x.x; }).join('\n');
    if (b.type === 'command') return d.lines.map(function (l) { return l.c; }).join('\n');
    return '';
  }

  function boardText(page) {
    if (!page.board) return '';
    return page.board.items.map(function (i) { return i.tx || ''; }).filter(Boolean).join('\n');
  }

  function pageText(page) {
    var props = (page.props || []).map(function (p) { return p.k + ': ' + p.v; }).join('\n');
    return (props ? props + '\n' : '') + page.blocks.map(blockText).filter(Boolean).join('\n') + (page.board ? '\n' + boardText(page) : '');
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
    if (data.expiresAt) page.expiresAt = data.expiresAt;
    if (data.kind === 'board') page.board = cleanBoard(data.board);
    if (data.kind === 'book') page.book = cleanBook(data.book);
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
      icon: source.icon, blocks: source.lock ? [] : cloneBlocks(source.blocks)
    });
    if (source.lock) { copy.lock = Object.assign({}, source.lock); source = Object.assign({}, source, { props: null, ink: null, board: null }); }
    if (source.props) copy.props = JSON.parse(JSON.stringify(source.props));
    if (source.ink) copy.ink = JSON.parse(JSON.stringify(source.ink));
    if (source.board) copy.board = JSON.parse(JSON.stringify(source.board));
    /* لكل ورقة معرّف جديد، وo يدل على الأصل حتى تُنسخ كتابته (book.js). */
    if (source.book) copy.book = { f: source.book.f.map(function (f) { return Object.assign({}, f); }), s: source.book.s.map(function (x) { return Object.assign({}, x, { id: uid(), o: x.id }); }) };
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
    var code = null, math = null, pipes = [];
    /* جدول Markdown: صف عناوين ثم صف شرطات ثم الصفوف. غير ذلك يبقى نصًا. */
    var flush = function () {
      if (!pipes.length) return;
      var cells = pipes.map(function (r) { return r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(function (c) { return textOf(inlineMarkdown(c.trim().replace(/\\\|/g, '|'))); }); });
      if (pipes.length > 1 && /^[\s|:-]+$/.test(pipes[1]) && pipes[1].indexOf('-') >= 0) blocks.push(newBlock('table', { data: cleanData('table', { h: true, rows: [cells[0]].concat(cells.slice(2)) }) }));
      else pipes.forEach(function (r) { blocks.push(newBlock('text', { html: inlineMarkdown(r.trim()) })); });
      pipes = [];
    };
    lines.forEach(function (line) {
      if (code === null && math === null) {
        if (/^\s*\|.*\|\s*$/.test(line)) { pipes.push(line); return; }
        flush();
      }
      if (math !== null) {
        if (/^\s*\$\$\s*$/.test(line)) { blocks.push(newBlock('math', { data: { tex: math.join('\n') } })); math = null; } else math.push(line);
        return;
      }
      if (code === null && /^\s*\$\$\s*$/.test(line)) { math = []; return; }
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
      else if ((m = s.match(/^(?:[-*+]\s+)?\[([ xX]?)\]\s+(.*)$/))) { var dv = readDue(m[2]); add('todo', dv.text, { checked: /x/i.test(m[1]), due: dv.due, time: dv.time, rep: dv.rep }); }
      /* نقطة لها موعد هي مهمة، حتى لو نُسي المربع [ ]. */
      else if ((m = s.match(/^(?:[-*+•]|\d+[.)])\s+(.*)$/)) && readDue(m[1]).due) { var du = readDue(m[1]); add('todo', du.text, { due: du.due, time: du.time, rep: du.rep }); }
      else if ((m = s.match(/^[-*+•]\s+(.*)$/))) add('bullet', m[1]);
      else if ((m = s.match(/^\d+[.)]\s+(.*)$/))) add('number', m[1]);
      else if ((m = s.match(/^>\s?(.*)$/))) add('quote', m[1]);
      else add('text', s);
    });
    flush();
    if (math !== null) blocks.push(newBlock('math', { data: { tex: math.join('\n') } }));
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
        case 'todo': return pad + '- [' + (b.checked ? 'x' : ' ') + '] ' + text + dueText(b);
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
        case 'math': return '$$\n' + b.data.tex + '\n$$';
        case 'tabs': return b.data.tabs.map(function (x) { return '**' + x.n + '**\n\n' + x.x; }).join('\n\n');
        case 'video': return b.data.url ? '[Video](' + b.data.url + ')' : '';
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

  /* ---------- الصفحات المقفلة ----------
     المحفوظ هو النص المشفر في page.lock فقط. المحتوى المفتوح يبقى في الذاكرة ولا يُكتب ولا يُرسل. */

  function cleanLock(v) {
    var b64 = function (x, max) { return typeof x === 'string' && x.length > 0 && x.length <= max && /^[A-Za-z0-9+\/]+={0,2}$/.test(x); };
    return v && typeof v === 'object' && b64(v.s, 64) && b64(v.i, 64) && b64(v.c, 8000000) && v.n >= 100000 && v.n <= 5000000 ? { s: v.s, i: v.i, c: v.c, n: Math.floor(v.n) } : null;
  }
  function blank(page) { page.blocks = [newBlock('text')]; delete page.ink; delete page.props; return page; }

  /* النسخة الوحيدة المسموح بخروجها من الذاكرة: حفظ، مزامنة، نسخة احتياطية. */
  function sealed(state) {
    var locked = state.order.filter(function (id) { return state.pages[id] && state.pages[id].lock; });
    if (!locked.length) return state;
    var pages = Object.assign({}, state.pages);
    locked.forEach(function (id) { pages[id] = blank(Object.assign({}, pages[id])); pages[id].blocks[0].id = 'locked'; });
    return Object.assign({}, state, { pages: pages });
  }

  /* ---------- البحث والاستبدال في كل الصفحات ---------- */

  function replacer(find, repl) {
    var tag = String(find).match(/^#([\p{L}\p{N}_-]{1,40})$/u), esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&').replace(/\s/g, '\\s'); };
    var re = tag ? new RegExp('(^|[\\s(])#' + esc(tag[1]) + '(?![\\p{L}\\p{N}_-])', 'giu') : new RegExp(esc(String(find)), 'giu');
    var to = tag && repl && repl[0] !== '#' ? '#' + repl : repl;
    return function (text, count) {
      return String(text).replace(re, function (all, lead) { count.n++; return (tag ? lead : '') + to; });
    };
  }
  /* نستبدل في النص الظاهر فقط، ولا نلمس الوسوم ولا عناوين الروابط. */
  function replaceHtml(html, run, count) {
    return String(html || '').split(/(<[^>]*>)/).map(function (part) {
      if (!part || part[0] === '<') return part;
      var plain = part.replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      var before = count.n, out = run(plain, count);
      return count.n === before ? part : escapeHtml(out).replace(/\u00a0/g, '&nbsp;');
    }).join('');
  }

  /* dry يعدّ فقط. يرجع {n, pages: [ids]}. onPage يُستدعى قبل تعديل كل صفحة لحفظ نسختها. */
  function replaceAll(state, find, repl, dry, onPage) {
    var total = { n: 0, pages: [] };
    if (!String(find || '').trim()) return total;
    var run = replacer(find, String(repl || ''));
    state.order.forEach(function (id) {
      var p = state.pages[id], count = { n: 0 };
      if (!p || p.lock || !isLive(state, id)) return;
      var c = JSON.parse(JSON.stringify({ title: p.title, blocks: p.blocks, props: p.props || [], board: p.board || null }));
      var go = function (v) { return run(v, count); };
      c.title = go(c.title).slice(0, 300);
      c.props.forEach(function (x) { x.v = go(x.v).slice(0, 300); });
      c.blocks.forEach(function (b) {
        var d = b.data;
        if (!d) { b.html = replaceHtml(b.html, run, count); return; }
        if (b.type === 'table') d.rows = d.rows.map(function (r) { return r.map(go); });
        else if (b.type === 'database') d.rows.forEach(function (r) { d.cols.forEach(function (col) { if (col.t === 'text' && typeof r.c[col.id] === 'string') r.c[col.id] = go(r.c[col.id]); }); });
        else if (b.type === 'image') d.cap = go(d.cap);
        else if (b.type === 'bookmark') d.title = go(d.title || '');
        else if (b.type === 'tabs') d.tabs.forEach(function (x) { x.n = go(x.n); x.x = go(x.x); });
        b.data = cleanData(b.type, d);
      });
      if (c.board) c.board.items.forEach(function (x) { if (typeof x.tx === 'string') x.tx = go(x.tx); });
      if (!count.n) return;
      total.n += count.n; total.pages.push(id);
      if (dry) return;
      if (onPage) onPage(p);
      p.title = c.title; p.blocks = c.blocks; p.updatedAt = Date.now();
      if (c.props.length) p.props = c.props;
      if (c.board) p.board = c.board;
    });
    return total;
  }

  /* ---------- الملاحظات المؤقتة ---------- */

  var TEMP_MIN = 30 * 60000, TEMP_MAX = 7 * 86400000;
  /* تحذف ما انتهت مدته نهائيًا. الصفحات الفرعية تبقى وتنتقل لأب المحذوفة. */
  function purgeExpired(state, now) {
    var gone = state.order.filter(function (id) { var at = state.pages[id].expiresAt; return at && at <= now; });
    gone.forEach(function (id) {
      var parent = state.pages[id].parentId;
      delete state.pages[id];
      state.order.splice(state.order.indexOf(id), 1);
      state.order.forEach(function (other) {
        var p = state.pages[other];
        if (p.parentId === id) p.parentId = parent;
        if (!p.blocks.some(function (b) { return b.type === 'page' && b.pageId === id; })) return;
        p.blocks = p.blocks.filter(function (b) { return b.type !== 'page' || b.pageId !== id; });
        if (!p.blocks.length) p.blocks.push(newBlock('text'));
      });
    });
    if (gone.length) {
      state.tabs = (state.tabs || []).filter(function (id) { return state.pages[id]; });
      if (!state.pages[state.currentId]) state.currentId = null;
    }
    return gone;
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
          checked: b.checked === true, open: b.open !== false, pageId: safeId(b.pageId), due: b.due, time: b.time, rep: b.rep, mday: b.mday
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
      var props = (Array.isArray(p.props) ? p.props : []).slice(0, 20).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { k: str(x.k, 60), v: str(x.v, 300) }; });
      if (props.length) state.pages[id].props = props;
      if (p.done === true) state.pages[id].done = true;
      if (p.inbox === true) state.pages[id].inbox = true;
      if (Number(p.expiresAt) > 0) state.pages[id].expiresAt = Number(p.expiresAt);
      var lock = cleanLock(p.lock);
      if (lock) { state.pages[id].lock = lock; blank(state.pages[id]); }
      if (typeof p.pub === 'string' && /^[a-z0-9]{16}$/.test(p.pub)) state.pages[id].pub = p.pub;
      if (!lock && p.board && typeof p.board === 'object') state.pages[id].board = cleanBoard(p.board);
      if (!lock && p.book && typeof p.book === 'object') state.pages[id].book = cleanBook(p.book);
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
    purgeExpired(state, Date.now());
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

  /* ---------- شبكة المعرفة: روابط [[ ]]، الروابط العكسية، الوسوم، الرسم البياني ---------- */

  function wikiLinks(text) {
    var out = [], re = /\[\[([^\[\]\n]{1,200})\]\]/g, m;
    while ((m = re.exec(String(text || '')))) {
      var name = m[1].split('|')[0].split('#')[0].trim();
      if (name && out.indexOf(name) < 0) out.push(name);
    }
    return out;
  }

  function findByTitle(state, title) {
    var low = String(title).trim().toLowerCase();
    if (!low) return null;
    for (var i = 0; i < state.order.length; i++) {
      var p = state.pages[state.order[i]];
      if (p && isLive(state, p.id) && String(p.title || '').trim().toLowerCase() === low) return p;
    }
    return null;
  }

  function linksFrom(state, id) {
    var page = state.pages[id], ids = [];
    if (!page) return ids;
    var add = function (target) { if (target && target.id !== id && isLive(state, target.id) && ids.indexOf(target.id) < 0) ids.push(target.id); };
    wikiLinks(pageText(page)).forEach(function (name) { add(findByTitle(state, name)); });
    page.blocks.forEach(function (b) { if (b.type === 'page' && b.pageId) add(state.pages[b.pageId]); });
    return ids;
  }

  function backlinks(state, id) {
    var me = state.pages[id], out = [];
    if (!me) return out;
    var title = String(me.title || '').trim().toLowerCase();
    state.order.forEach(function (pid) {
      var p = state.pages[pid];
      if (!p || pid === id || !isLive(state, pid)) return;
      var text = pageText(p);
      var linked = title && wikiLinks(text).some(function (n) { return n.toLowerCase() === title; });
      var viaBlock = p.blocks.some(function (b) { return b.type === 'page' && b.pageId === id; });
      if (!linked && !viaBlock) return;
      var at = title ? text.toLowerCase().indexOf('[[' + title) : -1;
      out.push({ page: p, snippet: at >= 0 ? text.slice(Math.max(0, at - 40), at + 90).replace(/\s+/g, ' ') : '' });
    });
    return out;
  }

  /* صفحات تذكر عنوان هذه الصفحة نصيًا دون رابط [[ ]]. */
  function unlinkedMentions(state, id) {
    var me = state.pages[id], title = me ? String(me.title || '').trim().toLowerCase() : '';
    if (title.length < 3) return [];
    var linked = backlinks(state, id).map(function (b) { return b.page.id; });
    return state.order.map(function (pid) { return state.pages[pid]; }).filter(function (p) {
      return p && p.id !== id && isLive(state, p.id) && linked.indexOf(p.id) < 0 && pageText(p).toLowerCase().indexOf(title) >= 0;
    });
  }

  var TAG_RE = /(^|[\s(])#([\p{L}\p{N}_-]{1,40})/gu;
  function tagsOf(text) {
    var out = [], m;
    TAG_RE.lastIndex = 0;
    while ((m = TAG_RE.exec(String(text || '')))) { var tg = m[2].toLowerCase(); if (!/^\d+$/.test(tg) && out.indexOf(tg) < 0) out.push(tg); }
    return out;
  }

  function tagIndex(state) {
    var map = {};
    state.order.forEach(function (pid) {
      var p = state.pages[pid];
      if (!p || !isLive(state, pid)) return;
      tagsOf(pageText(p)).forEach(function (tg) { (map[tg] = map[tg] || []).push(p.id); });
    });
    return Object.keys(map).map(function (tg) { return { tag: tg, pages: map[tg] }; }).sort(function (a, b) { return b.pages.length - a.pages.length || (a.tag < b.tag ? -1 : 1); });
  }

  /* الدورة: الصفحة الأم ثم صفحاتها الفرعية بترتيبها. الدرس يعيد دورته كاملة. */
  function lessons(state, id) {
    var page = state.pages[id];
    if (!page) return [];
    var kids = function (pid) { return children(state, pid).filter(function (p) { return !p.board; }); };
    if (kids(id).length) return [page].concat(kids(id));
    var parent = state.pages[page.parentId];
    return parent && isLive(state, parent.id) && !parent.board ? [parent].concat(kids(parent.id)) : [page];
  }

  function graph(state) {
    var nodes = [], edges = [], seen = {};
    state.order.forEach(function (pid) { var p = state.pages[pid]; if (p && isLive(state, pid)) { nodes.push({ id: pid, title: p.title || '', board: !!p.board }); seen[pid] = true; } });
    nodes.forEach(function (n) {
      linksFrom(state, n.id).forEach(function (to) { if (seen[to]) edges.push([n.id, to]); });
      var par = state.pages[n.id].parentId;
      if (par && seen[par] && !edges.some(function (e) { return e[0] === par && e[1] === n.id; })) edges.push([par, n.id]);
    });
    return { nodes: nodes, edges: edges };
  }

  function dayTitle(d) {
    d = d || new Date();
    var z = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate());
  }

  /* ---------- صيغ الجدول: =SUM(A1:A3) و =B2*C2 ---------- */

  function colIndex(letters) { var n = 0; for (var i = 0; i < letters.length; i++) n = n * 26 + letters.charCodeAt(i) - 64; return n - 1; }
  function colName(i) { var s = ''; i++; while (i > 0) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; }

  /* ctx يحفظ نتائج الخلايا ويكشف الدوران (خلية تعتمد على نفسها) فلا يتكرر الحساب. */
  function evalFormula(rows, text, ctx) {
    ctx = ctx || { memo: {}, open: {}, depth: 0 };
    var src = String(text).slice(1).replace(/\s+/g, '').toUpperCase(), pos = 0;
    var cellNum = function (c, r) {
      var raw = rows[r] && rows[r][c];
      if (raw === undefined || raw === '') return 0;
      if (String(raw).charAt(0) === '=') {
        var key = c + ',' + r;
        if (ctx.open[key] || ctx.depth > 200) return NaN;
        if (!(key in ctx.memo)) { ctx.open[key] = true; ctx.depth++; ctx.memo[key] = evalFormula(rows, raw, ctx); ctx.depth--; ctx.open[key] = false; }
        return ctx.memo[key];
      }
      var v = parseFloat(String(raw).replace(/,/g, ''));
      return isNaN(v) ? 0 : v;
    };
    var refs = function (a, b) {
      var ma = a.match(/^([A-Z]{1,2})(\d{1,3})$/), mb = b.match(/^([A-Z]{1,2})(\d{1,3})$/);
      if (!ma || !mb) return null;
      var c1 = colIndex(ma[1]), c2 = colIndex(mb[1]), r1 = +ma[2] - 1, r2 = +mb[2] - 1, out = [];
      for (var r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) for (var c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) out.push(cellNum(c, r));
      return out;
    };
    var fail = false;
    function expr() { var v = term(); while (src[pos] === '+' || src[pos] === '-') { var op = src[pos++]; var w = term(); v = op === '+' ? v + w : v - w; } return v; }
    function term() { var v = factor(); while (src[pos] === '*' || src[pos] === '/') { var op = src[pos++]; var w = factor(); v = op === '*' ? v * w : v / w; } return v; }
    function factor() {
      if (src[pos] === '-') { pos++; return -factor(); }
      if (src[pos] === '(') { pos++; var v = expr(); if (src[pos] !== ')') fail = true; pos++; return v; }
      var m = src.slice(pos).match(/^(\d+\.?\d*|\.\d+)/);
      if (m) { pos += m[1].length; return parseFloat(m[1]); }
      m = src.slice(pos).match(/^(SUM|AVG|MIN|MAX|COUNT)\(([A-Z]{1,2}\d{1,3}):([A-Z]{1,2}\d{1,3})\)/);
      if (m) {
        pos += m[0].length;
        var list = refs(m[2], m[3]);
        if (!list || !list.length) { fail = true; return 0; }
        if (m[1] === 'SUM') return list.reduce(function (a, b) { return a + b; }, 0);
        if (m[1] === 'AVG') return list.reduce(function (a, b) { return a + b; }, 0) / list.length;
        if (m[1] === 'MIN') return Math.min.apply(null, list);
        if (m[1] === 'MAX') return Math.max.apply(null, list);
        return list.length;
      }
      m = src.slice(pos).match(/^([A-Z]{1,2})(\d{1,3})/);
      if (m) { pos += m[0].length; return cellNum(colIndex(m[1]), +m[2] - 1); }
      fail = true; pos = src.length + 1;
      return 0;
    }
    var v = expr();
    if (fail || pos !== src.length || !isFinite(v)) return NaN;
    return Math.round(v * 1e6) / 1e6;
  }

  var api = {
    videoEmbed: videoEmbed, wikiLinks: wikiLinks, findByTitle: findByTitle, linksFrom: linksFrom, backlinks: backlinks,
    unlinkedMentions: unlinkedMentions, tagsOf: tagsOf, tagIndex: tagIndex, graph: graph, dayTitle: dayTitle, isDay: isDay, purgeExpired: purgeExpired, TEMP_MIN: TEMP_MIN, TEMP_MAX: TEMP_MAX, sealed: sealed, replaceAll: replaceAll, dueText: dueText,
    lessons: lessons, evalFormula: evalFormula, colName: colName,
    TYPES: TYPES, ICONS: ICONS, COLORS: COLORS, MAX_INDENT: MAX_INDENT, uid: uid, escapeHtml: escapeHtml, textOf: textOf,
    newBlock: newBlock, defaultState: defaultState, createPage: createPage, children: children,
    descendants: descendants, breadcrumbs: breadcrumbs, isLive: isLive, trashPage: trashPage,
    restorePage: restorePage, deleteForever: deleteForever, movePage: movePage, cloneBlocks: cloneBlocks,
    duplicatePage: duplicatePage, rangeEnd: rangeEnd, moveRange: moveRange, visibleBlocks: visibleBlocks,
    listNumber: listNumber, shortcutFor: shortcutFor, inlineMarkdown: inlineMarkdown,
    markdownToBlocks: markdownToBlocks, blocksToMarkdown: blocksToMarkdown, fold: fold, search: search,
    stats: stats, normalize: normalize, createHistory: createHistory,
    DATA_TYPES: DATA_TYPES, defaultData: defaultData, cleanData: cleanData, cleanBoard: cleanBoard, cleanBook: cleanBook, PAPERS: PAPERS,
    blockText: blockText, boardText: boardText, pageText: pageText
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Core = api;
})(this);
