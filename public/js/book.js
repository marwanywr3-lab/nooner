/* الدفتر: أوراق فارغة أو صفحات PDF، تُكتب عليها بالقلم.
   ترتيب الأوراق في page.book، والكتابة والملفات في bookstore.js. الدفاتر محفوظة على هذا الجهاز فقط ولا تتزامن (sync.js). مكتبة PDF لا تُحمّل إلا عند فتح دفتر فيه ملف. */
(function (root) {
  'use strict';
  var N = root.Nooner, C = root.Core, K = root.BookCore, S = root.BookStore, B = root.NoonerBlocks, el = B.el;
  var section = document.getElementById('book');
  if (!section) return;
  var LIB = 'vendor/pdf/', MAX_PAGES = 10000, WHOLE = 20 * 1024 * 1024, KEY = 'nooner.book.v1';
  var COLORS = ['#1d1d1d', '#6b7280', '#ef4444', '#f97316', '#eab308', '#22c55e', '#2563eb', '#8b5cf6', '#ec4899', '#ffffff'];
  var MARKS = ['#facc15', '#4ade80', '#38bdf8', '#f472b6', '#fb923c', '#a78bfa'];
  var T = {
    ar: {
      make: 'دفتر أو PDF', open: 'فتح ملف PDF', openNote: 'اكتب عليه، وظلّل، وصدّره بكتابتك.', empty: 'أو ابدأ دفترًا فارغًا', blank: 'فارغ', lined: 'مسطّر', grid: 'مربعات', dots: 'منقّط', book: 'دفتر جديد', name: 'اسم الدفتر',
      hand: 'تحريك', pen: 'قلم', highlighter: 'هايلايتر', eraser: 'ممحاة', lasso: 'تحديد', shape: 'أشكال', text: 'نص', image: 'صورة', laser: 'قلم مؤقت (يختفي بعد الرسم)', undo: 'تراجع', redo: 'إعادة',
      ball: 'حبر', pencil: 'رصاص', brush: 'فرشاة', whole: 'الخط كامل', exact: 'الجزء الملموس', line: 'خط', arrow: 'سهم', rect: 'مربع', ellipse: 'دائرة', size: 'السماكة', color: 'لون مخصص',
      pages: 'الصفحات', outline: 'الفهرس', find: 'بحث', findPh: 'ابحث داخل الملف', noFind: 'لا توجد نتائج.', scan: 'إذا كان الملف مصوّرًا بالماسح فلا يوجد فيه نص للبحث.', noOutline: 'هذا الملف ليس فيه فهرس.', reading: 'نقرأ الملف...',
      add: 'إضافة ورقة', addAfter: 'إضافة بعد الصفحة {n}', addPdf: 'صفحات من ملف PDF', dup: 'تكرار', up: 'نقل لأعلى', down: 'نقل لأسفل', mark: 'إشارة مرجعية', marks: 'المُعلَّمة فقط', del: 'حذف', noMarks: 'لا توجد صفحات مُعلَّمة.', last: 'الدفتر يحتاج ورقة واحدة على الأقل.', gone: 'حُذفت الصفحة {n}.',
      cut: 'قص', copy: 'نسخ', paste: 'لصق', lassoHint: 'ارسم حلقة حول ما تريد نقله أو تكبيره.', touchDraw: 'الإصبع يكتب', touchPan: 'الإصبع يحرّك الصفحة', penSeen: 'اكتب بالقلم، والإصبع يحرّك الصفحة.',
      zoomIn: 'تكبير', zoomOut: 'تصغير', fit: 'ملء العرض', page: 'رقم الصفحة', pg: 'صفحة {n}',
      exp: 'تنزيل PDF مع كتابتي', making: 'نجهّز الملف...', made: 'نزل الملف.', expFail: 'ما قدرنا نجهّز الملف. جرّب مرة ثانية.',
      notPdf: 'هذا ليس ملف PDF صالحًا.', pass: 'الملف محمي بكلمة مرور. احفظ منه نسخة بدون كلمة مرور ثم افتحها.', noRoom: 'مساحة الجهاز لا تكفي لحفظ الملف.', noLib: 'ما قدرنا نحمّل قارئ PDF. تأكد من الإنترنت وجرّب مرة ثانية.', many: 'الدفتر يتسع لـ 10000 ورقة.', opening: 'نفتح الملف...',
      lost: 'تعذر الحفظ على هذا الجهاز.', here: 'الدفاتر وملفات PDF محفوظة على هذا الجهاز فقط. نزّل نسخة من المهم منها.',
      missing: 'هذا الملف غير موجود على هذا الجهاز.', retry: 'حاول مرة ثانية', backup: 'النسخة الاحتياطية لا تشمل الدفاتر وملفات PDF. نزّلها من قائمة الدفتر.'
    },
    en: {
      make: 'Notebook or PDF', open: 'Open a PDF', openNote: 'Write on it, highlight it, and export it with your notes.', empty: 'Or start an empty notebook', blank: 'Blank', lined: 'Lined', grid: 'Grid', dots: 'Dotted', book: 'New notebook', name: 'Notebook name',
      hand: 'Move', pen: 'Pen', highlighter: 'Highlighter', eraser: 'Eraser', lasso: 'Select', shape: 'Shapes', text: 'Text', image: 'Picture', laser: 'Disappearing pen', undo: 'Undo', redo: 'Redo',
      ball: 'Ink', pencil: 'Pencil', brush: 'Brush', whole: 'Whole stroke', exact: 'Only what you touch', line: 'Line', arrow: 'Arrow', rect: 'Rectangle', ellipse: 'Circle', size: 'Size', color: 'Custom color',
      pages: 'Pages', outline: 'Outline', find: 'Search', findPh: 'Search in this file', noFind: 'No results.', scan: 'A scanned file has no text to search.', noOutline: 'This file has no outline.', reading: 'Reading the file...',
      add: 'Add a page', addAfter: 'Add after page {n}', addPdf: 'Pages from a PDF', dup: 'Duplicate', up: 'Move up', down: 'Move down', mark: 'Bookmark', marks: 'Bookmarked only', del: 'Delete', noMarks: 'No bookmarked pages.', last: 'A notebook needs at least one page.', gone: 'Page {n} deleted.',
      cut: 'Cut', copy: 'Copy', paste: 'Paste', lassoHint: 'Draw a loop around what you want to move or resize.', touchDraw: 'Finger writes', touchPan: 'Finger moves the page', penSeen: 'Write with the pen. Your finger moves the page.',
      zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit width', page: 'Page number', pg: 'Page {n}',
      exp: 'Download PDF with my notes', making: 'Preparing the file...', made: 'File downloaded.', expFail: 'We could not prepare the file. Try again.',
      notPdf: 'This is not a valid PDF file.', pass: 'This file has a password. Save a copy without the password, then open it.', noRoom: 'This device has no room for the file.', noLib: 'We could not load the PDF reader. Check your connection and try again.', many: 'A notebook holds up to 10000 pages.', opening: 'Opening the file...',
      lost: 'We could not save on this device.', here: 'Notebooks and PDF files are saved on this device only. Download a copy of anything important.',
      missing: 'This file is not on this device.', retry: 'Try again', backup: 'The backup does not include notebooks and PDF files. Download them from the notebook menu.'
    }
  };
  function t(k, n) { return T[root.I18n.lang()][k].replace('{n}', n); }

  var set = { tool: 'pen', pen: 'pen', shape: 'line', exact: false, touch: '', told: false, c: { pen: '#1d1d1d', highlighter: '#facc15', shape: '#2563eb', text: '#1d1d1d' }, w: { pen: 2, highlighter: 14, eraser: 10, shape: 2, text: 16 }, at: {} };
  try { var kept = JSON.parse(localStorage.getItem(KEY)) || {}; Object.keys(set).forEach(function (k) { if (typeof kept[k] === typeof set[k]) set[k] = typeof set[k] === 'object' ? Object.assign(set[k], kept[k]) : kept[k]; }); } catch (e) { /* افتراضي */ }
  function keepSet() { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* ممتلئ */ } }

  var id = null, shape = '', gen = 0, ink = {}, loaded = false;
  var nodes = {}, docs = {}, scale = 1, auto = true, now = 0;
  var undo = [], redo = [], act = null, sel = null, clip = null, editing = null, pics = {};
  var built = false, view, col, live, lctx, tools, bar, side, titleIn, numIn, totalEl, undoB, redoB, touchB, sideB, io, thumbIo, tab = 'pages', onlyMarks = false;
  var ruler = document.createElement('canvas').getContext('2d');

  function page() { return N.state().pages[id]; }
  function sheets() { var p = page(); return p && p.book ? p.book.s : []; }
  function sheet(sid) { return sheets().filter(function (x) { return x.id === sid; })[0]; }
  function itemsOf(sid) { return ink[sid] || []; }
  function sized(items) { return items.map(function (it) { return it.t === 'text' && !it.h ? Object.assign({}, it, { h: K.wrap(ruler, it).length * it.s * K.LINE }) : it; }); }

  /* ---------- قارئ PDF ---------- */

  var libP = null;
  function lib() {
    return libP || (libP = import(new URL(LIB + 'pdf.min.mjs?v=1', document.baseURI).href).then(function (m) {
      m.GlobalWorkerOptions.workerSrc = new URL(LIB + 'pdf.worker.min.mjs?v=1', document.baseURI).href;
      return m;
    }).catch(function () { libP = null; throw new Error('noLib'); }));
  }
  /* الملف الصغير يُقرأ كله. والكبير تُقرأ منه الأجزاء المطلوبة فقط من القرص، فلا يملأ الذاكرة مهما كان حجمه. */
  function parse(data) {
    var base = new URL(LIB, document.baseURI).href, big = data.size > WHOLE;
    return Promise.all([lib(), data.slice(0, big ? 65536 : data.size).arrayBuffer()]).then(function (x) {
      var m = x[0], first = new Uint8Array(x[1]), opt = { cMapUrl: base + 'cmaps/', cMapPacked: true, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', iccUrl: base + 'iccs/', enableXfa: false };
      if (big) {
        var range = new m.PDFDataRangeTransport(data.size, first);
        range.requestDataRange = function (from, to) { data.slice(from, to).arrayBuffer().then(function (b) { range.onDataRange(from, new Uint8Array(b)); }); };
        opt.range = range; opt.rangeChunkSize = 262144; opt.disableAutoFetch = true; opt.disableStream = true;
      } else opt.data = first;
      return m.getDocument(opt).promise;
    });
  }
  function doc(fid) {
    if (!docs[fid]) {
      docs[fid] = S.file(fid).then(parse);
      docs[fid].catch(function () { setTimeout(function () { delete docs[fid]; }, 0); });
    }
    return docs[fid];
  }
  function freeDocs(keep) { Object.keys(docs).forEach(function (f) { if (keep.indexOf(f) >= 0) return; docs[f].then(function (d) { d.loadingTask.destroy(); }).catch(function () {}); delete docs[f]; }); }

  /* ---------- عرض الأوراق: لا يُرسم إلا ما قرب من الشاشة ---------- */

  function density(s, k) { var d = k * Math.min(devicePixelRatio || 1, 2.5), max = 9e6; return Math.min(d, Math.sqrt(max / (s.w * s.h))); }
  function canvas(s, d) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(s.w * d)); c.height = Math.max(1, Math.round(s.h * d)); return c; }

  function drawInk(sid, skip) {
    var n = nodes[sid], s = sheet(sid);
    if (!n || !s || !n.on) return;
    var d = density(s, scale), w = Math.round(s.w * d), h = Math.round(s.h * d);
    if (n.ink.width !== w || n.ink.height !== h) { n.ink.width = w; n.ink.height = h; }
    var ctx = n.ink.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(w / s.w, 0, 0, h / s.h, 0, 0);
    itemsOf(sid).forEach(function (it, i) { if (!skip || skip.indexOf(i) < 0) K.paint(ctx, it, function (x) { return pic(x, sid); }); });
  }
  function pic(it, sid) {
    var p = pics[it.src];
    if (!p) { p = pics[it.src] = new Image(); p.onload = function () { drawInk(sid); }; p.src = it.src; }
    return p.complete && p.naturalWidth ? p : null;
  }

  function drawBack(sid) {
    var n = nodes[sid], s = sheet(sid), g = gen;
    if (!n || !s || !n.on) return;
    var d = density(s, scale);
    if (n.at === d) return;
    n.at = d;
    if (!s.f) { var c = canvas(s, d), x = c.getContext('2d'); x.setTransform(c.width / s.w, 0, 0, c.height / s.h, 0, 0); K.paintPaper(x, s.k, s.w, s.h); swap(n, c); return; }
    if (n.task) { n.task.cancel(); n.task = null; }
    doc(s.f).then(function (pdf) { return pdf.getPage(s.n); }).then(function (pg) {
      if (g !== gen || !n.on || n.at !== d) return;
      var c = canvas(s, d), vp = pg.getViewport({ scale: 1 });
      n.task = pg.render({ canvas: c, viewport: pg.getViewport({ scale: c.width / vp.width }) });
      if (!n.links) links(n, pg);
      return n.task.promise.then(function () { n.task = null; if (g === gen && n.on && n.at === d) { swap(n, c); mark(sid); } });
    }).catch(function (e) {
      if (e && e.name === 'RenderingCancelledException') return;
      if (g !== gen || n.at !== d) return;
      n.at = 0;
      n.msg.textContent = '';
      n.msg.appendChild(el('p', { text: t(e.message === 'noLib' ? 'noLib' : 'missing') }));
      n.msg.appendChild(el('button', { class: 'btn', text: t('retry'), onclick: function () { drawBack(sid); } }));
      n.msg.hidden = false;
    });
  }
  function swap(n, c) { c.className = 'bk-back'; n.back.replaceWith(c); n.back = c; n.msg.hidden = true; }
  function links(n, pg) {
    n.links = [];
    pg.getAnnotations().then(function (list) {
      var vp = pg.getViewport({ scale: 1 });
      n.links = list.filter(function (a) { return a.subtype === 'Link' && (a.url || a.dest); }).map(function (a) {
        var p = vp.convertToViewportPoint(a.rect[0], a.rect[1]), q = vp.convertToViewportPoint(a.rect[2], a.rect[3]);
        return { b: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])], url: a.url, dest: a.dest };
      });
    }).catch(function () {});
  }
  function release(n) { if (n.task) { n.task.cancel(); n.task = null; } n.at = 0; n.back.width = n.back.height = n.ink.width = n.ink.height = 0; }

  function layout() {
    if (io) io.disconnect();
    io = new IntersectionObserver(function (list) {
      list.forEach(function (e) {
        var sid = e.target.dataset.id, n = nodes[sid];
        if (!n || n.on === e.isIntersecting) return;
        n.on = e.isIntersecting;
        if (n.on) { drawBack(sid); drawInk(sid); } else release(n);
      });
    }, { root: view, rootMargin: '80% 0px' });
    if (sel) unselect();
    var old = nodes;
    nodes = {};
    col.textContent = '';
    sheets().forEach(function (s, i) {
      var n = old[s.id];
      if (!n) {
        n = { on: false, at: 0, links: null, back: el('canvas', { class: 'bk-back', width: '0', height: '0' }), ink: el('canvas', { class: 'bk-ink', width: '0', height: '0' }), msg: el('div', { class: 'bk-msg', hidden: '' }) };
        n.box = el('div', { class: 'bk-sheet', 'data-id': s.id }, [n.back, n.ink, n.msg]);
      }
      n.box.setAttribute('aria-label', t('pg', i + 1));
      nodes[s.id] = n;
      col.appendChild(n.box);
      io.observe(n.box);
    });
    totalEl.textContent = '/ ' + sheets().length;
    resize();
    renderSide();
  }

  function resize() {
    if (auto) scale = fitScale();
    sheets().forEach(function (s) { var b = nodes[s.id].box; b.style.width = s.w * scale + 'px'; b.style.height = s.h * scale + 'px'; });
    placeSel(); placeText();
  }
  function fitScale() {
    var w = Math.max.apply(0, sheets().map(function (s) { return s.w; }).concat(1)), room = view.clientWidth - (view.clientWidth < 700 ? 12 : 48);
    return Math.max(0.2, Math.min(room / w, innerWidth < 1000 ? 4 : 1.5));
  }
  var sharper;
  function sharpen(ms) { clearTimeout(sharper); sharper = setTimeout(function () { Object.keys(nodes).forEach(function (sid) { if (nodes[sid].on) { drawBack(sid); drawInk(sid); } }); }, ms); }

  /* نثبّت النقطة التي تحت الإصبع أو المؤشر أثناء التكبير. */
  function zoom(next, cx, cy) {
    next = Math.max(0.2, Math.min(6, next));
    var r = view.getBoundingClientRect();
    if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    var s = nearest(cy), b = s && nodes[s.id].box.getBoundingClientRect();
    if (!b) return;
    var fx = (cx - b.left) / b.width, fy = (cy - b.top) / b.height;
    auto = false; scale = next;
    resize();
    b = nodes[s.id].box.getBoundingClientRect();
    view.scrollLeft += b.left + fx * b.width - cx;
    view.scrollTop += b.top + fy * b.height - cy;
    sharpen(180);
  }
  function nearest(y) {
    var best = null, gap = Infinity;
    sheets().forEach(function (s) { var b = nodes[s.id].box.getBoundingClientRect(), d = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0; if (d < gap) { gap = d; best = s; } });
    return best;
  }
  function here() { var r = view.getBoundingClientRect(); return nearest(r.top + r.height * 0.4) || sheets()[0]; }
  function indexOf(sid) { return sheets().findIndex(function (s) { return s.id === sid; }); }
  function go(i, y) {
    var s = sheets()[Math.max(0, Math.min(sheets().length - 1, i))];
    if (!s) return;
    var b = nodes[s.id].box.getBoundingClientRect(), r = view.getBoundingClientRect();
    view.scrollTop += b.top - r.top - 8 + (y ? y * scale - r.height / 3 : 0);
    track();
  }
  function track() {
    if (!id) return;
    var i = indexOf((here() || {}).id);
    if (i < 0) return;
    now = i;
    if (document.activeElement !== numIn) numIn.value = i + 1;
    var on = side.querySelector('.bk-thumb.on'), next = side.querySelector('[data-thumb="' + sheets()[i].id + '"]');
    if (on !== next) { if (on) on.classList.remove('on'); if (next) { next.classList.add('on'); next.scrollIntoView({ block: 'nearest' }); } }
    if (tab === 'pages') syncActs();
    clearTimeout(track.t);
    track.t = setTimeout(function () { if (!id) return; set.at[id] = i; var k = Object.keys(set.at); if (k.length > 60) delete set.at[k[0]]; keepSet(); }, 600);
  }

  /* ---------- التعديل والحفظ ---------- */

  function put(sid, items) {
    ink[sid] = items;
    drawInk(sid); refreshThumb(sid);
    return S.saveInk(id, sid, items);
  }
  function change(sid, after) {
    var before = itemsOf(sid);
    if (before === after) return;
    after = sized(after);
    undo.push({ sid: sid, before: before, after: after }); if (undo.length > 100) undo.shift();
    redo = []; syncUndo();
    var p = page();
    if (Date.now() - p.updatedAt > 20000) N.touch();
    put(sid, after).catch(function () { N.toast(t('lost')); });
  }
  function setSheets(next, noStep) {
    var p = page();
    if (!noStep) { undo.push({ before: p.book.s, after: next }); redo = []; }
    p.book = { f: p.book.f, s: next };
    shape = JSON.stringify(p.book);
    N.touch();
    layout(); syncUndo();
  }
  function back(from, to, key) {
    var x = from.pop();
    if (!x) return;
    to.push(x);
    unselect();
    if (x.sid) { put(x.sid, x[key]).catch(function () { N.toast(t('lost')); }); if (nodes[x.sid] && !nodes[x.sid].on) go(indexOf(x.sid)); } else setSheets(x[key], true);
    syncUndo();
  }
  function doUndo() { back(undo, redo, 'before'); }
  function doRedo() { back(redo, undo, 'after'); }
  function syncUndo() { undoB.disabled = !undo.length; redoB.disabled = !redo.length; }

  /* ---------- التحديد ---------- */

  function select(sid, list) {
    unselect(true);
    if (!list.length) { renderBar(); return; }
    sel = { sid: sid, list: list, box: el('div', { class: 'bk-sel' }, [el('i', { 'data-grip': '1' })]) };
    nodes[sid].box.appendChild(sel.box);
    placeSel(); renderBar();
  }
  function unselect(quiet) { if (!sel) return; sel.box.remove(); sel = null; if (!quiet) renderBar(); }
  function selItems() { return sel.list.map(function (i) { return itemsOf(sel.sid)[i]; }).filter(Boolean); }
  function placeSel(items) {
    if (!sel) return;
    var b = K.boxAll(items || selItems()), s = sheet(sel.sid), pad = 6 / scale;
    if (!s || !Number.isFinite(b[0])) return;
    sel.at = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
    sel.box.style.cssText = 'left:' + sel.at[0] / s.w * 100 + '%;top:' + sel.at[1] / s.h * 100 + '%;width:' + (sel.at[2] - sel.at[0]) / s.w * 100 + '%;height:' + (sel.at[3] - sel.at[1]) / s.h * 100 + '%';
  }
  function editSel(fn) { var list = sel.list; change(sel.sid, itemsOf(sel.sid).map(function (it, i) { return list.indexOf(i) >= 0 ? fn(it) : it; })); placeSel(); }
  function delSel() { var x = sel; unselect(); change(x.sid, itemsOf(x.sid).filter(function (it, i) { return x.list.indexOf(i) < 0; })); }
  function copySel() { clip = selItems(); }
  function insert(sid, items) { var n = itemsOf(sid).length; change(sid, itemsOf(sid).concat(items)); setTool('lasso'); select(sid, items.map(function (x, i) { return n + i; })); }
  function paste() {
    if (!clip) return;
    var s = here(), b = K.boxAll(clip), dx = Math.min(14, s.w - b[2] - 4), dy = Math.min(14, s.h - b[3] - 4);
    insert(s.id, clip.map(function (it) { return K.move(it, dx, dy); }));
  }

  /* ---------- النص ---------- */

  function editText(sid, x, y) {
    var items = itemsOf(sid), i = K.pick(items, x, y, 0), s = sheet(sid), it = i >= 0 && items[i].t === 'text' ? items[i] : null;
    if (!it) {
      var bw = Math.min(260, s.w - 20), at = root.I18n.lang() === 'ar' ? x - bw : x;
      i = -1;
      it = { t: 'text', c: set.c.text, s: set.w.text, x: Math.max(8, Math.min(at, s.w - bw - 8)), y: Math.max(0, y - set.w.text * 0.7), bw: bw, v: '' };
    }
    var area = el('textarea', { class: 'bk-text', dir: 'auto', rows: '1', 'aria-label': t('text') });
    editing = { sid: sid, i: i, it: Object.assign({}, it), area: area };
    area.value = it.v;
    nodes[sid].box.appendChild(area);
    if (i >= 0) drawInk(sid, [i]);
    area.addEventListener('input', placeText);
    area.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') area.blur(); });
    area.addEventListener('blur', endText);
    placeText(); area.focus(); renderBar();
  }
  function placeText() {
    if (!editing) return;
    var a = editing.area, it = editing.it, s = sheet(editing.sid);
    if (!s) return;
    a.style.cssText = 'left:' + it.x / s.w * 100 + '%;top:' + it.y / s.h * 100 + '%;width:' + it.bw * scale + 'px;font:' + it.s * scale + 'px/' + K.LINE + ' ' + K.FONT + ';color:' + it.c;
    a.style.height = '0'; a.style.height = a.scrollHeight + 'px';
  }
  function endText() {
    if (!editing) return;
    var e = editing, v = e.area.value.replace(/\s+$/, ''), items = itemsOf(e.sid);
    editing = null;
    e.area.remove();
    var it = Object.assign({}, e.it, { v: v }); delete it.h;
    var next = e.i < 0 ? (v.trim() ? items.concat([it]) : items) : v.trim() ? items.map(function (x, i) { return i === e.i ? it : x; }) : items.filter(function (x, i) { return i !== e.i; });
    if (JSON.stringify(sized([it])[0]) === JSON.stringify(items[e.i])) next = items;
    if (next === items) drawInk(e.sid); else change(e.sid, next);
    renderBar();
  }

  function addImage() {
    var input = el('input', { type: 'file', accept: 'image/*' });
    input.addEventListener('change', function () {
      if (!input.files[0] || !id) return;
      var s = here();
      B.compressImage(input.files[0], 1200, 300000).then(function (src) {
        var im = new Image();
        im.onload = function () {
          var k = Math.min(1, s.w * 0.6 / im.naturalWidth, s.h * 0.5 / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
          pics[src] = im;
          insert(s.id, [{ t: 'image', x: (s.w - w) / 2, y: (s.h - h) / 2, iw: w, ih: h, src: src }]);
        };
        im.src = src;
      }, function (e) { N.toast(root.I18n.t(e && e.message === 'big' ? 'w_imageBig' : 'w_imageBad')); });
    });
    input.click();
  }

  /* ---------- القلم والإصبع ---------- */

  var touches = {}, pan = null, fling = 0, frame = 0;

  function at(e, sid) {
    var s = sheet(sid), b = nodes[sid].box.getBoundingClientRect();
    return [Math.max(0, Math.min(s.w, (e.clientX - b.left) / b.width * s.w)), Math.max(0, Math.min(s.h, (e.clientY - b.top) / b.height * s.h))];
  }
  function useLive(sid) {
    var s = sheet(sid), n = nodes[sid], w = n.ink.width, h = n.ink.height;
    if (live.parentNode !== n.box) n.box.insertBefore(live, n.msg);
    if (live.width !== w || live.height !== h) { live.width = w; live.height = h; }
    lctx.setTransform(w / s.w, 0, 0, h / s.h, 0, 0);
  }
  function wipe() { lctx.save(); lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, live.width, live.height); lctx.restore(); }
  function paintLive() {
    frame = 0;
    if (!act) return;
    wipe();
    if (act.item) K.paint(lctx, act.item);
    if (act.moved) act.moved.forEach(function (it) { K.paint(lctx, it, function (x) { return pic(x, act.sid); }); });
    if (act.loop) {
      lctx.save(); lctx.strokeStyle = '#2563eb'; lctx.fillStyle = 'rgba(37,99,235,.08)'; lctx.lineWidth = 1.4 / scale; lctx.setLineDash([6 / scale, 4 / scale]);
      lctx.beginPath(); act.loop.forEach(function (q, i) { lctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); lctx.stroke(); lctx.fill(); lctx.restore();
    }
    if (act.kind === 'erase') { lctx.save(); lctx.strokeStyle = '#6b7280'; lctx.lineWidth = 1 / scale; lctx.beginPath(); lctx.arc(act.last[0], act.last[1], set.w.eraser, 0, 7); lctx.stroke(); lctx.restore(); }
  }
  function later() { if (!frame) frame = requestAnimationFrame(paintLive); }

  function down(e) {
    if (e.target.closest('button, textarea, .bk-msg')) return;
    cancelAnimationFrame(fling);
    if (editing) editing.area.blur();
    if (document.activeElement && document.activeElement !== view && document.activeElement.blur) document.activeElement.blur();
    view.focus({ preventScroll: true });
    if (e.pointerType === 'mouse' && e.button === 1) { e.preventDefault(); startPan(e); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (e.pointerType === 'pen' && !set.touch) { set.touch = 'pan'; keepSet(); syncTools(); N.toast(t('penSeen')); }
    if (e.pointerType === 'touch') {
      if (act && act.pen) return; /* راحة اليد أثناء الكتابة */
      touches[e.pointerId] = [e.clientX, e.clientY];
      if (Object.keys(touches).length === 2) { cancel(); startPan(e); return; }
      if (Object.keys(touches).length > 2) return;
      if (set.touch === 'pan' && !onSel(e)) { startPan(e); return; }
    }
    if (set.tool === 'hand') { startPan(e); return; }
    var box = e.target.closest('.bk-sheet');
    if (!box || !loaded || act) return;
    var sid = box.dataset.id, p = at(e, sid);
    if (!nodes[sid].on) return;
    try { view.setPointerCapture(e.pointerId); } catch (err) { /* مصدر لا يدعم الالتقاط */ }
    act = { id: e.pointerId, sid: sid, pen: e.pointerType === 'pen', from: p, last: p, time: performance.now() };
    useLive(sid);
    var tool = e.button === 5 || e.buttons === 32 ? 'eraser' : set.tool; /* طرف الممحاة في بعض الأقلام */
    if (tool === 'pen' || tool === 'highlighter') {
      act.kind = 'draw';
      act.item = { t: tool === 'pen' ? set.pen : 'highlighter', c: set.c[tool], w: set.w[tool], p: [] };
      point(e);
    } else if (tool === 'eraser') { act.kind = 'erase'; act.before = itemsOf(sid); rub(p); }
    else if (tool === 'shape') { act.kind = 'shape'; act.item = { t: set.shape, c: set.c.shape, w: set.w.shape, b: [p[0], p[1], p[0], p[1]] }; }
    else if (tool === 'text') act.kind = 'text';
    else if (tool === 'lasso') {
      if (onSel(e)) {
        act.kind = e.target.closest('[data-grip]') ? 'scale' : 'move';
        act.items = selItems(); act.box = sel.at.slice(); act.sid = sel.sid; act.from = act.last = at(e, sel.sid);
        useLive(act.sid);
      } else { unselect(); act.kind = 'loop'; act.loop = [p]; }
    }
    later();
  }
  function onSel(e) {
    if (!sel || set.tool !== 'lasso') return false;
    var b = sel.box.getBoundingClientRect(), g = 14;
    return e.clientX >= b.left - 4 && e.clientX <= b.right + g && e.clientY >= b.top - 4 && e.clientY <= b.bottom + g;
  }
  function point(e) {
    var p = at(e, act.sid), it = act.item, n = it.p.length, t0 = performance.now(), d = n ? Math.hypot(p[0] - act.last[0], p[1] - act.last[1]) : 9;
    if (n && d < Math.min(0.9, 1.2 / scale)) return;
    if (it.t === 'brush') {
      var w = e.pointerType === 'pen' && e.pressure > 0 ? it.w * (0.35 + 1.5 * e.pressure) : it.w * Math.min(1.7, Math.max(0.5, 1.7 - d * scale / Math.max(1, t0 - act.time) * 0.8));
      act.thick = act.thick ? act.thick * 0.65 + w * 0.35 : w;
      p.push(act.thick);
    }
    it.p.push(p); act.last = p; act.time = t0;
  }
  function rub(p) {
    /* نمر على كل المسافة من آخر نقطة، فالحركة السريعة لا تقفز فوق الخطوط. */
    var from = act.last, n = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / set.w.eraser)), next = itemsOf(act.sid);
    for (var i = 1; i <= n; i++) next = K.erase(next, from[0] + (p[0] - from[0]) * i / n, from[1] + (p[1] - from[1]) * i / n, set.w.eraser, set.exact);
    act.last = p;
    if (next !== itemsOf(act.sid)) { ink[act.sid] = next; drawInk(act.sid); }
  }

  function moveOn(e) {
    if (touches[e.pointerId]) touches[e.pointerId] = [e.clientX, e.clientY];
    if (pan) { doPan(e); return; }
    if (!act || e.pointerId !== act.id) return;
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [], p = at(e, act.sid);
    if (!list.length) list = [e];
    if (act.kind === 'draw') list.forEach(point);
    else if (act.kind === 'erase') list.forEach(function (x) { rub(at(x, act.sid)); });
    else if (act.kind === 'shape') act.item.b = K.SHAPES.indexOf(act.item.t) < 2 ? K.snap(act.from[0], act.from[1], p[0], p[1]) : [act.from[0], act.from[1], p[0], p[1]];
    else if (act.kind === 'loop') act.loop.push(p);
    else if (act.kind === 'move' || act.kind === 'scale') {
      if (!act.moved) drawInk(act.sid, sel.list);
      var b = act.box, k = act.kind === 'scale' ? Math.max(0.1, Math.min(10, Math.max((p[0] - b[0]) / (b[2] - b[0]), (p[1] - b[1]) / (b[3] - b[1])))) : 1;
      act.moved = act.items.map(function (it) { return act.kind === 'scale' ? K.move(it, 0, 0, k, b[0], b[1]) : K.move(it, p[0] - act.from[0], p[1] - act.from[1]); });
      placeSel(act.moved);
    }
    later();
  }

  function up(e) {
    delete touches[e.pointerId];
    if (pan) { endPan(e); return; }
    if (!act || e.pointerId !== act.id) return;
    var a = act;
    if (e.type === 'pointercancel') { cancel(); return; }
    act = null; wipe();
    if (a.kind === 'draw' && a.item.p.length) change(a.sid, itemsOf(a.sid).concat([a.item]));
    else if (a.kind === 'erase') { var after = itemsOf(a.sid); ink[a.sid] = a.before; change(a.sid, after); }
    else if (a.kind === 'shape' && Math.hypot(a.item.b[2] - a.item.b[0], a.item.b[3] - a.item.b[1]) > 3) change(a.sid, itemsOf(a.sid).concat([a.item]));
    else if (a.kind === 'text') editText(a.sid, a.from[0], a.from[1]);
    else if (a.kind === 'loop') {
      var small = K.boxAll([{ t: 'pen', p: a.loop }]), hit = small[2] - small[0] < 6 && small[3] - small[1] < 6 ? [K.pick(itemsOf(a.sid), a.from[0], a.from[1], 6)].filter(function (i) { return i >= 0; }) : K.lasso(itemsOf(a.sid), a.loop);
      select(a.sid, hit);
    } else if (a.moved && sel) { var list = sel.list; change(a.sid, itemsOf(a.sid).map(function (it, i) { var n = list.indexOf(i); return n >= 0 ? a.moved[n] : it; })); placeSel(); }
  }
  /* إصبع ثانية أو انقطاع: نلغي ما بدأ. */
  function cancel() {
    if (!act) return;
    var a = act;
    act = null; wipe();
    if (a.kind === 'erase') ink[a.sid] = a.before;
    drawInk(a.sid); placeSel();
  }

  function middle() { var k = Object.keys(touches), a = touches[k[0]], b = touches[k[1]]; return b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])] : a ? [a[0], a[1], 0] : null; }
  function startPan(e) {
    try { view.setPointerCapture(e.pointerId); } catch (err) { /* لا يدعم */ }
    var m = e.pointerType === 'touch' ? middle() : [e.clientX, e.clientY, 0];
    pan = { m: m, x0: e.clientX, y0: e.clientY, far: false, vx: 0, vy: 0, time: performance.now(), wide: m[2], scale: scale, touch: e.pointerType === 'touch' };
    view.classList.add('panning');
  }
  function doPan(e) {
    var m = pan.touch ? middle() : [e.clientX, e.clientY, 0];
    if (!m) return;
    if (m[2] && pan.wide) { if (Math.abs(m[2] / pan.wide - 1) > 0.02 || pan.zooming) { pan.zooming = true; zoom(pan.scale * m[2] / pan.wide, m[0], m[1]); } }
    var dx = m[0] - pan.m[0], dy = m[1] - pan.m[1], t1 = performance.now(), dt = Math.max(1, t1 - pan.time);
    view.scrollLeft -= dx; view.scrollTop -= dy;
    pan.vx = pan.vx * 0.6 + dx / dt * 0.4; pan.vy = pan.vy * 0.6 + dy / dt * 0.4;
    pan.m = m; pan.time = t1;
    if (Math.hypot(e.clientX - pan.x0, e.clientY - pan.y0) > 6 || m[2]) pan.far = true;
  }
  function endPan(e) {
    var p = pan, m = middle();
    if (p.touch && m) { p.m = m; p.wide = 0; p.vx = p.vy = 0; return; } /* بقيت إصبع واحدة: تكمل التحريك */
    pan = null;
    view.classList.remove('panning');
    if (!p.far) {
      var box = document.elementFromPoint(e.clientX, e.clientY), sid = box && box.closest('.bk-sheet') ? box.closest('.bk-sheet').dataset.id : null;
      if (!sid || !nodes[sid] || e.type === 'pointercancel') return;
      if (set.tool === 'hand') follow(sid, at(e, sid)); else if (set.tool === 'text' && loaded) { var q = at(e, sid); editText(sid, q[0], q[1]); }
      return;
    }
    if (!p.touch || performance.now() - p.time > 80) return;
    var last = performance.now();
    (function glide() {
      fling = requestAnimationFrame(function () {
        var n = performance.now(), dt = Math.min(40, n - last); last = n;
        view.scrollLeft -= p.vx * dt; view.scrollTop -= p.vy * dt;
        var f = Math.pow(0.996, dt); p.vx *= f; p.vy *= f;
        if (Math.hypot(p.vx, p.vy) > 0.03) glide();
      });
    })();
  }
  /* لمسة في وضع التحريك على رابط داخل الملف. */
  function follow(sid, p) {
    var hit = (nodes[sid].links || []).filter(function (l) { return p[0] >= l.b[0] && p[0] <= l.b[2] && p[1] >= l.b[1] && p[1] <= l.b[3]; })[0];
    if (!hit) return;
    if (hit.url) { if (/^(https?:|mailto:)/i.test(hit.url)) root.open(hit.url, '_blank', 'noopener,noreferrer'); } else jump(sheet(sid).f, hit.dest);
  }
  function jump(fid, dest) {
    doc(fid).then(function (d) {
      return Promise.resolve(typeof dest === 'string' ? d.getDestination(dest) : dest).then(function (x) { if (!x) return; return typeof x[0] === 'number' ? x[0] : d.getPageIndex(x[0]); });
    }).then(function (i) { if (i === undefined) return; var k = sheets().findIndex(function (s) { return s.f === fid && s.n === i + 1; }); if (k >= 0) { go(k); if (innerWidth < 760) toggleSide(false); } }).catch(function () {});
  }

  /* ---------- شريط الأدوات ---------- */

  var TOOLS = [['hand', 'hand'], ['pen', 'pencil'], ['highlighter', 'highlighter'], ['eraser', 'eraser'], ['lasso', 'lasso'], ['shape', 'shapes'], ['text', 'type'], ['image', 'image'], ['laser', 'laser']];
  function ib(icon, label, run, cls) { return el('button', { class: 'bd-b icon ' + (cls || ''), title: label, 'aria-label': label, icon: icon, size: 18, onclick: run }); }
  function setTool(name) {
    if (editing) endText();
    if (name !== 'lasso') unselect(true);
    set.tool = name; keepSet(); syncTools(); renderBar();
  }
  function syncTools() {
    [].forEach.call(tools.querySelectorAll('[data-tool]'), function (b) { var on = b.dataset.tool === set.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    view.dataset.tool = set.tool;
    var draws = set.touch !== 'pan';
    touchB.title = t(draws ? 'touchDraw' : 'touchPan'); touchB.setAttribute('aria-label', touchB.title); touchB.classList.toggle('on', draws);
    touchB.hidden = !(navigator.maxTouchPoints > 0) || set.tool === 'hand';
  }

  function renderBar() {
    bar.textContent = '';
    var key = set.tool, group = function (kids) { bar.appendChild(el('div', { class: 'bd-group' }, kids)); };
    var pickOne = function (list, cur, run) { group(list.map(function (x) { return el('button', { class: 'bd-b' + (x[0] === cur ? ' on' : ''), 'aria-pressed': String(x[0] === cur), text: x[1], onclick: function () { run(x[0]); keepSet(); renderBar(); } }); })); };
    var paint = function (list, cur, run) {
      var custom = el('input', { type: 'color', class: 'bd-custom', value: cur || '#1d1d1d', title: t('color'), 'aria-label': t('color') });
      custom.addEventListener('change', function () { run(custom.value); renderBar(); });
      group(list.map(function (c) { return el('button', { class: 'bd-sw' + (c === cur ? ' on' : ''), style: 'background:' + c, 'aria-label': c, onclick: function () { run(c); renderBar(); } }); }).concat([custom]));
    };
    var size = function (k, lo, hi) {
      var r = el('input', { type: 'range', min: lo, max: hi, step: hi > 30 ? 1 : 0.5, title: t('size'), 'aria-label': t('size') }), n = el('span', { class: 'draw-size', text: String(set.w[k]) });
      r.value = set.w[k];
      r.addEventListener('input', function () { set.w[k] = Number(r.value); n.textContent = r.value; if (k === 'text' && editing) { editing.it.s = set.w.text; delete editing.it.h; placeText(); } keepSet(); });
      group([r, n]);
    };
    bar.hidden = false;
    if (sel) {
      group([
        el('button', { class: 'bd-b', icon: 'copy', text: t('copy'), onclick: function () { copySel(); renderBar(); } }), el('button', { class: 'bd-b', icon: 'scissors', text: t('cut'), onclick: function () { copySel(); delSel(); } }),
        el('button', { class: 'bd-b', icon: 'layers', text: t('dup'), onclick: function () { insert(sel.sid, selItems().map(function (it) { return K.move(it, 14, 14); })); } }), el('button', { class: 'bd-b', icon: 'trash-2', text: t('del'), onclick: delSel })
      ]);
      if (selItems().some(function (x) { return x.t !== 'image'; })) paint(COLORS, null, function (c) { editSel(function (it) { return it.t === 'image' ? it : Object.assign({}, it, { c: c }); }); });
    } else if (key === 'pen') { pickOne([['pen', t('ball')], ['pencil', t('pencil')], ['brush', t('brush')]], set.pen, function (x) { set.pen = x; }); paint(COLORS, set.c.pen, color('pen')); size('pen', 0.5, 12); }
    else if (key === 'highlighter') { paint(MARKS, set.c.highlighter, color('highlighter')); size('highlighter', 4, 30); }
    else if (key === 'eraser') { pickOne([[false, t('whole')], [true, t('exact')]], set.exact, function (x) { set.exact = x; }); size('eraser', 3, 30); }
    else if (key === 'shape') { pickOne(K.SHAPES.map(function (x) { return [x, t(x)]; }), set.shape, function (x) { set.shape = x; }); paint(COLORS, set.c.shape, color('shape')); size('shape', 0.5, 12); }
    else if (key === 'text') { paint(COLORS, editing ? editing.it.c : set.c.text, color('text')); size('text', 8, 60); }
    else if (key === 'lasso') {
      group([el('span', { class: 'muted', text: t('lassoHint') })]);
      if (clip) group([el('button', { class: 'bd-b', text: t('paste'), onclick: paste })]);
    } else bar.hidden = true;
  }
  function color(k) { return function (c) { set.c[k] = c; keepSet(); if (k === 'text' && editing) { editing.it.c = c; placeText(); } }; }

  /* ---------- اللوحة الجانبية: الصفحات والفهرس والبحث ---------- */

  function toggleSide(on, which) {
    if (which) tab = which;
    side.hidden = on === undefined ? !side.hidden : !on;
    sideB.classList.toggle('on', !side.hidden);
    section.classList.toggle('side', !side.hidden);
    renderSide(); if (auto) { resize(); sharpen(0); }
  }
  function renderSide() {
    if (thumbIo) { thumbIo.disconnect(); thumbIo = null; }
    if (side.hidden) return;
    var keep = side.querySelector('.bk-list'), top = keep ? keep.scrollTop : 0;
    side.textContent = '';
    side.appendChild(el('div', { class: 'bk-tabs', role: 'tablist' }, ['pages', 'outline', 'find'].map(function (k) { return el('button', { role: 'tab', class: 'bd-b' + (k === tab ? ' on' : ''), 'aria-selected': String(k === tab), text: t(k), onclick: function () { tab = k; renderSide(); } }); }).concat([el('span', { class: 'grow' }), ib('x', root.I18n.t('close'), function () { toggleSide(false); })])));
    ({ pages: sidePages, outline: sideOutline, find: sideFind })[tab]();
    var list = side.querySelector('.bk-list');
    if (list) list.scrollTop = top;
  }
  function sidePages() {
    var acts = el('div', { class: 'bk-acts' }, [ib('plus', t('add'), askAdd), ib('copy', t('dup'), dupSheet), ib('arrow-up', t('up'), function () { shift(-1); }), ib('arrow-down', t('down'), function () { shift(1); }), ib('bookmark', t('mark'), toggleMark, 'bk-mark'), ib('trash-2', t('del'), delSheet), el('span', { class: 'grow' }), ib('star', t('marks'), function () { onlyMarks = !onlyMarks; renderSide(); }, onlyMarks ? 'on' : '')]);
    var list = el('div', { class: 'bk-list bk-thumbs' });
    side.appendChild(acts); side.appendChild(list);
    thumbIo = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { thumbIo && thumbIo.unobserve(e.target); drawThumb(e.target); } }); }, { root: list, rootMargin: '200px' });
    sheets().forEach(function (s, i) {
      if (onlyMarks && !s.m) return;
      var c = el('canvas'), b = el('button', { class: 'bk-thumb' + (i === now ? ' on' : ''), 'data-thumb': s.id, 'aria-label': t('pg', i + 1), onclick: function () { go(indexOf(s.id)); if (innerWidth < 760) toggleSide(false); } }, [c, el('span', { text: String(i + 1) })]);
      c.style.aspectRatio = s.w + '/' + s.h;
      if (s.m) b.appendChild(el('i', { icon: 'bookmark', size: 16 }));
      list.appendChild(b); thumbIo.observe(b);
    });
    if (!list.children.length) list.appendChild(el('p', { class: 'muted', text: t('noMarks') }));
    syncActs();
  }
  function syncActs() { var b = side.querySelector('.bk-mark'); if (b) b.classList.toggle('on', !!(sheets()[now] || {}).m); }
  var line = Promise.resolve();
  function drawThumb(b) {
    var sid = b.dataset.thumb, g = gen;
    /* واحدة بعد الأخرى كي لا يثقل الجهاز. */
    line = line.then(function () {
      var s = sheet(sid);
      if (g !== gen || !s || !b.isConnected) return;
      var c = b.firstChild, d = 220 / s.w, x = c.getContext('2d');
      c.width = 220; c.height = Math.round(s.h * d);
      var ready = Promise.resolve();
      if (!s.f) { x.setTransform(d, 0, 0, d, 0, 0); K.paintPaper(x, s.k, s.w, s.h); }
      else ready = doc(s.f).then(function (p) { return p.getPage(s.n); }).then(function (pg) { return pg.render({ canvas: c, viewport: pg.getViewport({ scale: 220 / pg.getViewport({ scale: 1 }).width }) }).promise; });
      return ready.then(function () { x.setTransform(d, 0, 0, d, 0, 0); itemsOf(sid).forEach(function (it) { K.paint(x, it, function (y) { return pic(y, sid); }); }); });
    }).catch(function () {});
  }
  var thumbT = {};
  function refreshThumb(sid) { if (side.hidden || tab !== 'pages') return; clearTimeout(thumbT[sid]); thumbT[sid] = setTimeout(function () { var b = side.querySelector('[data-thumb="' + sid + '"]'); if (b) drawThumb(b); }, 900); }

  function sideOutline() {
    var list = el('div', { class: 'bk-list list' }, [el('p', { class: 'muted', text: t('reading') })]), g = gen, files = page().book.f;
    side.appendChild(list);
    Promise.all(files.map(function (f) { return doc(f.id).then(function (d) { return d.getOutline(); }).catch(function () { return null; }); })).then(function (all) {
      if (g !== gen || !list.isConnected) return;
      list.textContent = '';
      all.forEach(function (items, i) {
        (function walk(rows, depth) { (rows || []).slice(0, 500).forEach(function (o) { var b = el('button', { onclick: function () { jump(files[i].id, o.dest); } }, [el('span', { dir: 'auto', text: o.title })]); b.style.paddingInlineStart = 10 + depth * 14 + 'px'; list.appendChild(b); if (depth < 4) walk(o.items, depth + 1); }); })(items, 0);
      });
      if (!list.children.length) list.appendChild(el('p', { class: 'muted', text: t('noOutline') }));
    });
  }

  var words = {}, query = '';
  function textOf(s) {
    if (!s.f) return Promise.resolve({ text: '', parts: [] });
    var k = s.f + ':' + s.n;
    return words[k] ? Promise.resolve(words[k]) : doc(s.f).then(function (d) { return d.getPage(s.n); }).then(function (pg) {
      return pg.getTextContent().then(function (tc) {
        var vp = pg.getViewport({ scale: 1 });
        return words[k] = K.readable(tc.items.filter(function (x) { return x.str; }).map(function (x) {
          var h = x.height || 10, a = vp.convertToViewportPoint(x.transform[4], x.transform[5] - h * 0.2), b = vp.convertToViewportPoint(x.transform[4] + x.width, x.transform[5] + h * 0.9);
          return { s: x.str, b: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])] };
        }));
      });
    });
  }
  function sideFind() {
    var input = el('input', { type: 'search', placeholder: t('findPh'), 'aria-label': t('find'), dir: 'auto' }), list = el('div', { class: 'bk-list list' }), run = 0, wait;
    input.value = query;
    side.appendChild(input); side.appendChild(list);
    var go_ = async function () {
      var me = ++run, g = gen, q = K.fold(input.value.trim()), found = 0;
      query = q;
      list.textContent = '';
      Object.keys(nodes).forEach(function (sid) { mark(sid); });
      if (q.length < 2) return;
      var note = el('p', { class: 'muted', text: t('reading') });
      list.appendChild(note);
      var all = sheets();
      for (var i = 0; i < all.length && found < 200; i++) {
        var read = null;
        try { read = await textOf(all[i]); } catch (e) { /* صفحة لا تُقرأ */ }
        if (me !== run || g !== gen || !list.isConnected) return;
        var flat = (read ? read.text : '') + ' ' + K.fold(itemsOf(all[i].id).filter(function (x) { return x.t === 'text'; }).map(function (x) { return x.v; }).join(' ')), at_ = flat.indexOf(q);
        if (at_ < 0) continue;
        found++;
        (function (n, snip) { list.insertBefore(el('button', { onclick: function () { var hit = hits(sheets()[n], q)[0]; go(n, hit && hit[1]); if (innerWidth < 760) toggleSide(false); } }, [el('span', { text: t('pg', n + 1) }), el('small', { dir: 'auto', text: snip })]), note); })(i, read && at_ < read.text.length ? K.around(read, at_, q.length) : flat.slice(Math.max(0, at_ - 30), at_ + q.length + 40));
        mark(all[i].id);
      }
      note.textContent = found ? '' : t('noFind') + ' ' + (page().book.f.length ? t('scan') : '');
    };
    input.addEventListener('input', function () { clearTimeout(wait); wait = setTimeout(go_, 250); });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { clearTimeout(wait); go_(); } });
    input.focus();
    if (query) go_();
  }
  function hits(s, q) { var w = s && words[s.f + ':' + s.n]; return w ? K.findIn(w, q) : []; }
  function mark(sid) {
    var n = nodes[sid], s = sheet(sid);
    if (!n || !s) return;
    [].forEach.call(n.box.querySelectorAll('.bk-hit'), function (x) { x.remove(); });
    if (query.length < 2 || side.hidden || tab !== 'find') return;
    hits(s, query).forEach(function (b) { n.box.insertBefore(el('div', { class: 'bk-hit', style: 'left:' + b[0] / s.w * 100 + '%;top:' + b[1] / s.h * 100 + '%;width:' + (b[2] - b[0]) / s.w * 100 + '%;height:' + (b[3] - b[1]) / s.h * 100 + '%' }), n.msg); });
  }

  /* ---------- الأوراق ---------- */

  function askAdd() {
    var i = now, cur = sheets()[i], fmt = function (k) {
      return el('button', { class: 'bk-paper', onclick: function () { box.close(); setSheets(splice(i + 1, 0, [{ id: C.uid(), w: cur.w, h: cur.h, k: k }])); go(i + 1); } }, [swatch(k), el('span', { text: t(k) })]);
    };
    var box = B.modal(t('addAfter', i + 1), [el('div', { class: 'bk-papers' }, C.PAPERS.map(fmt)), el('button', { class: 'btn', text: t('addPdf'), onclick: function () { box.close(); choose(i + 1); } })]);
  }
  function swatch(k) { var c = el('canvas', { width: '120', height: '150' }), x = c.getContext('2d'); x.scale(0.6, 0.6); K.paintPaper(x, k, 200, 250); return c; }
  function splice(i, n, list) { var a = sheets().slice(); a.splice.apply(a, [i, n].concat(list || [])); return a; }
  function dupSheet() {
    var i = now, s = sheets()[i], c = Object.assign({}, s, { id: C.uid() });
    delete c.m;
    if (itemsOf(s.id).length) { ink[c.id] = itemsOf(s.id); S.saveInk(id, c.id, ink[c.id]).catch(function () { N.toast(t('lost')); }); }
    setSheets(splice(i + 1, 0, [c])); go(i + 1);
  }
  function shift(d) { var i = now, s = sheets()[i], a = splice(i, 1); if (i + d < 0 || i + d > a.length) return; a.splice(i + d, 0, s); setSheets(a); go(i + d); }
  function toggleMark() { var i = now; setSheets(sheets().map(function (s, k) { if (k !== i) return s; var c = Object.assign({}, s); if (c.m) delete c.m; else c.m = true; return c; }), true); }
  function delSheet() { if (sheets().length < 2) { N.toast(t('last')); return; } var i = now; setSheets(splice(i, 1)); go(Math.min(i, sheets().length - 1)); N.toast(t('gone', i + 1), t('undo'), doUndo); }

  /* ---------- فتح ملف ---------- */

  function choose(into) {
    var input = el('input', { type: 'file', accept: 'application/pdf,.pdf' });
    input.addEventListener('change', function () { if (input.files[0]) openFile(input.files[0], into); });
    input.click();
  }
  async function openFile(file, into) {
    N.toast(t('opening'));
    var target = into === undefined ? null : id, fid = C.uid(), pdf, data = file;
    try {
      if (!/%PDF-/.test(new TextDecoder('latin1').decode(await file.slice(0, 1024).arrayBuffer()))) throw new Error('notPdf');
      pdf = await parse(data);
      if (pdf.numPages + (target ? sheets().length : 0) > MAX_PAGES) throw new Error('many');
      var list = [];
      for (var n = 1; n <= pdf.numPages; n++) { var pg = await pdf.getPage(n), vp = pg.getViewport({ scale: 1 }); list.push({ id: C.uid(), w: Math.round(vp.width * 100) / 100, h: Math.round(vp.height * 100) / 100, f: fid, n: n }); pg.cleanup(); }
      try { await S.addFile(fid, new Blob([data], { type: 'application/pdf' })); } catch (e) { throw new Error('noRoom'); }
    } catch (e) {
      if (pdf) pdf.loadingTask.destroy();
      N.toast(t(e.name === 'PasswordException' ? 'pass' : ['noLib', 'many', 'noRoom'].indexOf(e.message) >= 0 ? e.message : 'notPdf'));
      return;
    }
    docs[fid] = Promise.resolve(pdf);
    var name = file.name.replace(/\.pdf$/i, '').slice(0, 200), f = { id: fid, n: name, p: pdf.numPages };
    if (target) {
      if (target !== id) return;
      page().book.f = page().book.f.concat([f]);
      setSheets(splice(into, 0, list)); go(into);
    } else N.addPage({ title: name, icon: 'book-open', kind: 'book', book: { f: [f], s: list } });
    if (!set.told) { set.told = true; keepSet(); N.toast(t('here')); }
  }
  function create(k) { N.addPage({ title: '', icon: 'book-open', kind: 'book', book: { f: [], s: [{ id: C.uid(), w: 595, h: 842, k: k }] } }); titleIn.focus(); }
  function ask() {
    var box = B.modal(t('make'), [
      el('button', { class: 'bk-open', icon: 'upload', size: 22, onclick: function () { box.close(); choose(); } }, [el('span', {}, [el('strong', { text: t('open') }), el('small', { text: t('openNote') })])]),
      el('p', { class: 'muted', text: t('empty') }),
      el('div', { class: 'bk-papers' }, C.PAPERS.map(function (k) { return el('button', { class: 'bk-paper', onclick: function () { box.close(); create(k); } }, [swatch(k), el('span', { text: t(k) })]); })),
      el('p', { class: 'muted', text: t('here') })
    ]);
  }

  /* ---------- التصدير ---------- */

  function exportPdf(share) {
    var p = page(), g = gen;
    N.toast(t('making'));
    return root.BookExport.make(p.book, function (sid) { return itemsOf(sid); }, { file: S.file, doc: doc }).then(function (bytes) {
      if (g !== gen) return;
      var name = (N.titleOf(p).replace(/[\\/:*?"<>|]/g, '-') || 'nooner') + '.pdf', file = new File([bytes], name, { type: 'application/pdf' });
      if (share && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: N.titleOf(p) }).catch(function (e) { if (e.name !== 'AbortError') save(name, bytes); });
      save(name, bytes);
    }).catch(function () { N.toast(t('expFail')); });
  }
  function save(name, bytes) { N.download(name, bytes, 'application/pdf'); N.toast(t('made')); }

  /* ---------- البناء والفتح ---------- */

  function build() {
    built = true;
    titleIn = el('input', { class: 'bd-title', dir: 'auto', maxlength: '300' });
    titleIn.addEventListener('input', function () { N.setTitle(titleIn.value.slice(0, 300)); });
    tools = el('div', { class: 'bd-tools' });
    var right = el('div', { class: 'bk-right' });
    bar = el('div', { class: 'bd-style bk-style' });
    live = el('canvas', { class: 'bk-ink bk-live' }); lctx = live.getContext('2d');
    col = el('div', { class: 'bk-col' });
    view = el('div', { class: 'bk-view', tabindex: '0', dir: 'ltr' }, [col]);
    side = el('aside', { class: 'bk-side', hidden: '' });
    numIn = el('input', { class: 'bk-num', inputmode: 'numeric', dir: 'ltr' });
    totalEl = el('span', { dir: 'ltr' });
    numIn.addEventListener('change', function () { var n = parseInt(numIn.value, 10); if (n) go(n - 1); numIn.blur(); track(); });
    var zoomBox = el('div', { class: 'bd-zoom bk-zoom', dir: 'ltr' });
    section.appendChild(el('div', { class: 'bd-top' }, [titleIn, tools, el('span', { class: 'grow' }), right]));
    section.appendChild(el('div', { class: 'bk-body' }, [side, el('div', { class: 'bk-main' }, [view, bar, zoomBox])]));
    section.fill = function () { /* النصوص تُعاد عند تغيير اللغة */
      section.lang_ = root.I18n.lang();
      titleIn.placeholder = t('name'); titleIn.setAttribute('aria-label', t('name')); numIn.setAttribute('aria-label', t('page')); view.setAttribute('aria-label', t('pages'));
      tools.textContent = ''; right.textContent = ''; zoomBox.textContent = '';
      TOOLS.forEach(function (x) { var b = ib(x[1], t(x[0]), function () { if (x[0] === 'image') addImage(); else setTool(x[0]); }); b.dataset.tool = x[0]; tools.appendChild(b); });
      touchB = ib('pointer', '', function () { set.touch = set.touch === 'pan' ? 'draw' : 'pan'; keepSet(); syncTools(); N.toast(touchB.title); });
      undoB = ib('undo-2', t('undo'), doUndo); redoB = ib('redo-2', t('redo'), doRedo); sideB = ib('panel-left', t('pages'), function () { toggleSide(); }, side.hidden ? '' : 'on');
      [undoB, redoB, el('span', { class: 'bd-sep' }), touchB, ib('plus', t('add'), askAdd), ib('search', t('find'), function () { toggleSide(true, 'find'); }), sideB, ib('download', t('exp'), function () { exportPdf(); })].forEach(function (b) { right.appendChild(b); });
      [ib('zoom-out', t('zoomOut'), function () { zoom(scale / 1.2); }), ib('move-horizontal', t('fit'), function () { auto = true; var i = now; resize(); go(i); sharpen(0); }), ib('zoom-in', t('zoomIn'), function () { zoom(scale * 1.2); }), numIn, totalEl].forEach(function (b) { zoomBox.appendChild(b); });
      syncUndo(); syncTools(); renderBar();
    };
    section.fill();
    root.NoonerLaser.attach(view, function () { return set.tool === 'laser'; });
    view.addEventListener('pointerdown', down);
    view.addEventListener('pointermove', moveOn);
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('scroll', function () { if (!view.wait) view.wait = requestAnimationFrame(function () { view.wait = 0; track(); }); }, { passive: true });
    view.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom(scale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006), e.clientX, e.clientY); }, { passive: false });
    /* Safari: يمنع القلم من التمرير أو التحديد فوق الورقة. */
    view.addEventListener('touchstart', function (e) { if (!e.target.closest('button, textarea')) e.preventDefault(); }, { passive: false });
    view.addEventListener('contextmenu', function (e) { if (!e.target.closest('textarea')) e.preventDefault(); });
    new ResizeObserver(function () { if (!id || !view.clientWidth || view.w === view.clientWidth) return; view.w = view.clientWidth; if (auto) { var i = now; resize(); go(i); sharpen(150); } }).observe(view);
    document.addEventListener('keydown', key);
  }

  function key(e) {
    if (!id || section.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable || document.querySelector('dialog[open], .wk-modal')) return;
    var mod = e.ctrlKey || e.metaKey, k = e.code, did = true;
    if (mod && k === 'KeyZ') (e.shiftKey ? doRedo : doUndo)();
    else if (mod && k === 'KeyY') doRedo();
    else if (mod && k === 'KeyC' && sel) copySel();
    else if (mod && k === 'KeyX' && sel) { copySel(); delSel(); }
    else if (mod && k === 'KeyV' && clip) paste();
    else if (mod && k === 'KeyF') toggleSide(true, 'find');
    else if (mod || e.altKey) did = false;
    else if ((k === 'Delete' || k === 'Backspace') && sel) delSel();
    else if (k === 'Escape' && sel) unselect();
    else if ({ KeyP: 1, KeyH: 1, KeyE: 1, KeyL: 1, KeyT: 1, KeyV: 1, KeyS: 1 }[k]) setTool({ KeyP: 'pen', KeyH: 'highlighter', KeyE: 'eraser', KeyL: 'lasso', KeyT: 'text', KeyV: 'hand', KeyS: 'shape' }[k]);
    else did = false;
    if (did) { e.preventDefault(); e.stopPropagation(); }
  }

  function show(p) {
    if (!built) build();
    if (section.lang_ !== root.I18n.lang()) { section.fill(); if (id) renderSide(); }
    section.hidden = false;
    document.body.classList.add('book-on');
    if (document.activeElement !== titleIn) titleIn.value = p.title;
    var next = JSON.stringify(p.book);
    if (id === p.id) {
      if (next === shape) return;
      shape = next; cancel(); layout();
      var g0 = gen;
      S.ink(id).then(function (all) { if (g0 !== gen) return; Object.keys(all).forEach(function (sid) { if (!ink[sid]) { ink[sid] = sized(all[sid]); drawInk(sid); } }); });
      return;
    }
    leave();
    id = p.id; shape = next; gen++; loaded = false; auto = true;
    var g = gen;
    freeDocs(p.book.f.map(function (f) { return f.id; }));
    /* على الجوال يبدأ الملف بوضع التحريك، كي لا يكتب الإصبع وهو يقلّب الصفحات. */
    if (p.book.f.length && set.touch !== 'pan' && matchMedia('(pointer: coarse)').matches) { set.tool = 'hand'; syncTools(); }
    layout(); syncUndo(); renderBar();
    go(set.at[id] || 0); track();
    S.ink(id).catch(function () { N.toast(t('lost')); return {}; }).then(function (all) {
      if (g !== gen) return;
      Object.keys(all).forEach(function (sid) { ink[sid] = sized(all[sid]); drawInk(sid); refreshThumb(sid); });
      loaded = true;
    });
  }
  function leave() {
    if (!id) return;
    if (editing) endText();
    cancel(); unselect(true);
    cancelAnimationFrame(fling);
    if (io) io.disconnect();
    Object.keys(nodes).forEach(function (sid) { release(nodes[sid]); });
    id = null; gen++; nodes = {}; ink = {}; undo = []; redo = []; pics = {}; words = {}; query = ''; touches = {}; pan = null; now = 0; onlyMarks = false;
    col.textContent = '';
  }
  function hide() { if (!built) return; if (id) { leave(); freeDocs([]); } section.hidden = true; document.body.classList.remove('book-on'); }

  /* سحب ملف PDF إلى النافذة يفتحه. */
  document.addEventListener('dragover', function (e) { if ([].some.call((e.dataTransfer || {}).items || [], function (x) { return x.type === 'application/pdf'; })) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  document.addEventListener('drop', function (e) { var f = [].filter.call((e.dataTransfer || {}).files || [], function (x) { return x.type === 'application/pdf'; })[0]; if (f) { e.preventDefault(); openFile(f); } });
  document.getElementById('bookBtn').addEventListener('click', ask);
  function label() { document.querySelector('#bookBtn span').textContent = t('make'); }

  root.NoonerBook = {
    show: show, hide: hide, label: label, openFile: openFile, share: function () { exportPdf(true); }, backupNote: function () { return t('backup'); },
    menu: function () { return [{ label: t('exp'), icon: 'download', run: function () { exportPdf(); } }, { label: t('addPdf'), icon: 'upload', run: function () { choose(now + 1); } }]; },
    commands: function () { return [{ label: t('open'), icon: 'upload', run: function () { choose(); } }, { label: t('book'), icon: 'book-open', run: ask }]; },
    /* نسخة من صفحة: ننسخ كتابة كل ورقة إلى معرّفها الجديد ثم نفتحها. */
    copied: function (ids) {
      return Promise.all(ids.map(function (x) {
        var p = N.state().pages[x], pairs = p && p.book ? p.book.s.filter(function (s) { return s.o; }).map(function (s) { var o = [s.o, s.id]; delete s.o; return o; }) : [];
        return pairs.length ? S.copy(x, pairs) : null;
      })).catch(function () { N.toast(t('lost')); });
    },
    /* قبل الحذف النهائي. */
    drop: function (ids) {
      var all = N.state().pages, keep = [];
      Object.keys(all).forEach(function (x) { if (ids.indexOf(x) < 0 && all[x].book) all[x].book.f.forEach(function (f) { keep.push(f.id); }); });
      ids.forEach(function (x) { if (all[x] && all[x].book) S.drop(x, all[x].book.f.map(function (f) { return f.id; }), keep).catch(function () {}); });
    }
  };
  label();
  if (N.current() && N.current().book) N.render();
})(window);
