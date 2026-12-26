/* منطق الدفتر الخالص: ضغط الكتابة، والممحاة، والتحديد، والرسم على أي canvas. بلا DOM ولا تخزين.
   الإحداثيات بنقاط PDF من أعلى يسار الورقة، فتبقى الكتابة في مكانها مهما كان التكبير أو الجهاز.
   العناصر: خط قلم {t,c,w,p}، شكل {t,c,w,b:[x1,y1,x2,y2]}، نص {t:'text',c,s,x,y,bw,v}، صورة {t:'image',x,y,iw,ih,src}. */
(function (root) {
  'use strict';
  var PENS = { pen: { alpha: 1, cap: 'round' }, pencil: { alpha: 0.65, cap: 'round' }, brush: { alpha: 1, cap: 'round' }, highlighter: { alpha: 0.35, cap: 'butt' } };
  var SHAPES = ['line', 'arrow', 'rect', 'ellipse'];
  var FONT = 'system-ui, "Segoe UI", Tahoma, Arial, sans-serif', LINE = 1.35;
  var MAX_ITEMS = 100000, MAX_POINTS = 100000;
  var HEX = /^#[0-9a-f]{6}$/i, IMG = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

  function r1(v) { return Math.round(v * 10); }
  function ok(v) { return Number.isFinite(v) && Math.abs(v) < 20000; }
  function clamp(v, lo, hi, or) { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or; }

  /* ---------- الحفظ: النقاط فروق بعُشر نقطة، فيصغر الحجم إلى ربعه تقريبًا ---------- */

  function encode(items) {
    return JSON.stringify(items.map(function (it) {
      if (!it.p) return it;
      var o = { t: it.t, c: it.c, w: it.w }, q = [], x = 0, y = 0, thick = it.t === 'brush';
      it.p.forEach(function (a) {
        var nx = r1(a[0]), ny = r1(a[1]);
        q.push(nx - x, ny - y);
        if (thick) q.push(r1(a[2] || it.w));
        x = nx; y = ny;
      });
      o.q = q;
      return o;
    }));
  }

  /* يقرأ ما كُتب على أي جهاز، ويسقط كل ما ليس على الشكل المتوقع. */
  function decode(text) {
    var list;
    try { list = JSON.parse(text); } catch (e) { return []; }
    var out = [];
    (Array.isArray(list) ? list : []).slice(0, MAX_ITEMS).forEach(function (it) {
      if (!it || typeof it !== 'object') return;
      var c = HEX.test(it.c) ? it.c : '#1d1d1d', w = clamp(it.w, 0.3, 60, 2);
      if (PENS[it.t] && Object.prototype.hasOwnProperty.call(PENS, it.t)) {
        if (!Array.isArray(it.q)) return;
        var step = it.t === 'brush' ? 3 : 2, p = [], x = 0, y = 0;
        for (var i = 0; i + step <= it.q.length && p.length < MAX_POINTS; i += step) {
          x += it.q[i]; y += it.q[i + 1];
          if (!ok(x / 10) || !ok(y / 10)) return;
          p.push(step === 3 ? [x / 10, y / 10, clamp(it.q[i + 2] / 10, 0.1, 100, w)] : [x / 10, y / 10]);
        }
        if (p.length) out.push({ t: it.t, c: c, w: w, p: p });
      } else if (SHAPES.indexOf(it.t) >= 0) {
        if (Array.isArray(it.b) && it.b.length === 4 && it.b.every(ok)) out.push({ t: it.t, c: c, w: w, b: it.b.slice() });
      } else if (it.t === 'text') {
        if (typeof it.v === 'string' && it.v.trim() && ok(it.x) && ok(it.y)) out.push({ t: 'text', c: c, s: clamp(it.s, 6, 120, 16), x: it.x, y: it.y, bw: clamp(it.bw, 20, 3000, 240), v: it.v.slice(0, 5000) });
      } else if (it.t === 'image') {
        if (typeof it.src === 'string' && IMG.test(it.src) && it.src.length < 700000 && ok(it.x) && ok(it.y)) out.push({ t: 'image', x: it.x, y: it.y, iw: clamp(it.iw, 5, 5000, 200), ih: clamp(it.ih, 5, 5000, 200), src: it.src });
      }
    });
    return out;
  }

  /* ---------- هندسة ---------- */

  function box(it) {
    if (it.t === 'text') return [it.x, it.y, it.x + it.bw, it.y + (it.h || String(it.v).split('\n').length * it.s * LINE)];
    if (it.t === 'image') return [it.x, it.y, it.x + it.iw, it.y + it.ih];
    if (it.b) return [Math.min(it.b[0], it.b[2]), Math.min(it.b[1], it.b[3]), Math.max(it.b[0], it.b[2]), Math.max(it.b[1], it.b[3])];
    var o = [Infinity, Infinity, -Infinity, -Infinity];
    it.p.forEach(function (q) { o[0] = Math.min(o[0], q[0]); o[1] = Math.min(o[1], q[1]); o[2] = Math.max(o[2], q[0]); o[3] = Math.max(o[3], q[1]); });
    return o;
  }
  function boxAll(items) {
    return items.map(box).reduce(function (a, b) { return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; }, [Infinity, Infinity, -Infinity, -Infinity]);
  }

  /* نقاط تمثل العنصر، للتحديد والممحاة. */
  function outline(it) {
    if (it.p) return it.p;
    var b = it.b || box(it);
    if (it.t === 'line' || it.t === 'arrow') return [[b[0], b[1]], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], [b[2], b[3]]];
    if (it.t === 'ellipse') {
      var pts = [];
      for (var i = 0; i <= 24; i++) pts.push([(b[0] + b[2]) / 2 + Math.cos(i * Math.PI / 12) * (b[2] - b[0]) / 2, (b[1] + b[3]) / 2 + Math.sin(i * Math.PI / 12) * (b[3] - b[1]) / 2]);
      return pts;
    }
    return [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]];
  }

  function inside(poly, x, y) {
    var hit = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  }
  /* العنصر محدد إذا كان نصفه على الأقل داخل الحلقة. */
  function lasso(items, poly) {
    var out = [];
    items.forEach(function (it, i) {
      var pts = outline(it), n = pts.filter(function (q) { return inside(poly, q[0], q[1]); }).length;
      if (n * 2 >= pts.length) out.push(i);
    });
    return out;
  }
  function near(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    var u = len ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len)) : 0;
    return Math.hypot(a[0] + u * dx - px, a[1] + u * dy - py);
  }
  function touches(it, x, y, r) {
    var pts = outline(it), d = r + (it.w || 0) / 2;
    if (pts.length === 1) return Math.hypot(pts[0][0] - x, pts[0][1] - y) <= d;
    for (var i = 1; i < pts.length; i++) if (near(x, y, pts[i - 1], pts[i]) <= d) return true;
    return false;
  }
  /* أعلى عنصر تحت النقطة. النص والصورة يُلتقطان من أي مكان داخلهما. */
  function pick(items, x, y, r) {
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i], b = box(it);
      if (it.t === 'text' || it.t === 'image' ? x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3] : touches(it, x, y, r)) return i;
    }
    return -1;
  }

  /* الممحاة تمسح الحبر والأشكال فقط. exact تقص الجزء الملموس، وإلا يُمسح الخط كله. ترجع نفس المصفوفة إن لم يتغير شيء. */
  function erase(items, x, y, r, exact) {
    var out = [], changed = false;
    items.forEach(function (it) {
      if (it.t === 'text' || it.t === 'image' || !touches(it, x, y, r)) { out.push(it); return; }
      changed = true;
      if (!exact || !it.p) return;
      var run = [], flush = function () { if (run.length > 1) out.push(Object.assign({}, it, { p: run })); run = []; };
      var visit = function (q) { if (Math.hypot(q[0] - x, q[1] - y) <= r + it.w / 2) flush(); else run.push(q); };
      it.p.forEach(function (q, i) {
        var a = it.p[i - 1];
        if (a) for (var n = Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 1.5), k = 1; k < n; k++) visit(q.map(function (v, m) { return Math.round((a[m] + (v - a[m]) * k / n) * 10) / 10; }));
        visit(q);
      });
      flush();
    });
    return changed ? out : items;
  }

  /* نقل وتكبير حول نقطة ثابتة. */
  function move(it, dx, dy, k, ox, oy) {
    k = k || 1; ox = ox || 0; oy = oy || 0;
    var X = function (v) { return ox + (v - ox) * k + dx; }, Y = function (v) { return oy + (v - oy) * k + dy; };
    if (it.p) return Object.assign({}, it, { w: it.w * k, p: it.p.map(function (q) { return q.length > 2 ? [X(q[0]), Y(q[1]), q[2] * k] : [X(q[0]), Y(q[1])]; }) });
    if (it.b) return Object.assign({}, it, { w: it.w * k, b: [X(it.b[0]), Y(it.b[1]), X(it.b[2]), Y(it.b[3])] });
    var o = Object.assign({}, it, { x: X(it.x), y: Y(it.y) });
    if (it.t === 'text') { o.s = it.s * k; o.bw = it.bw * k; if (it.h) o.h = it.h * k; } else { o.iw = it.iw * k; o.ih = it.ih * k; }
    return o;
  }

  /* الخط شبه المستقيم أفقيًا أو عموديًا يُضبط تمامًا. */
  function snap(x1, y1, x2, y2) {
    var a = Math.abs(Math.atan2(y2 - y1, x2 - x1)) * 180 / Math.PI;
    if (a < 4 || a > 176) y2 = y1; else if (Math.abs(a - 90) < 4) x2 = x1;
    return [x1, y1, x2, y2];
  }

  /* ---------- الرسم. المحرك مضبوط مسبقًا على نقاط الورقة ---------- */

  function rtl(s) { var m = String(s).match(/[A-Za-z\u00c0-\u024f\u0590-\u08ff\ufb1d-\ufefc]/); return !!m && /[\u0590-\u08ff\ufb1d-\ufefc]/.test(m[0]); }

  function wrap(ctx, it) {
    var out = [];
    ctx.font = it.s + 'px ' + FONT;
    String(it.v).split('\n').forEach(function (para) {
      var cur = '';
      para.split(/(\s+)/).forEach(function (word) {
        if (cur && ctx.measureText((cur + word).trimEnd()).width > it.bw) { out.push(cur.trimEnd()); cur = word.trimStart(); } else cur += word;
        while (ctx.measureText(cur).width > it.bw && cur.length > 1) {
          var n = cur.length - 1;
          while (n > 1 && ctx.measureText(cur.slice(0, n)).width > it.bw) n--;
          out.push(cur.slice(0, n)); cur = cur.slice(n);
        }
      });
      out.push(cur);
    });
    return out;
  }

  function head(it) {
    var b = it.b, a = Math.atan2(b[3] - b[1], b[2] - b[0]), s = Math.max(7, it.w * 3.5);
    return [[b[2], b[3]], [b[2] - s * Math.cos(a - 0.45), b[3] - s * Math.sin(a - 0.45)], [b[2] - s * Math.cos(a + 0.45), b[3] - s * Math.sin(a + 0.45)]];
  }

  function paint(ctx, it, imageOf) {
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = it.c || '#1d1d1d';
    ctx.lineWidth = it.w || 1;
    ctx.lineCap = ctx.lineJoin = 'round';
    var p = it.p, i;
    if (p) {
      ctx.globalAlpha = PENS[it.t].alpha;
      ctx.lineCap = PENS[it.t].cap;
      ctx.beginPath();
      if (p.length === 1) { ctx.arc(p[0][0], p[0][1], (p[0][2] || it.w) / 2, 0, Math.PI * 2); ctx.fill(); }
      else if (it.t === 'brush') {
        for (i = 1; i < p.length; i++) { ctx.lineWidth = ((p[i - 1][2] || it.w) + (p[i][2] || it.w)) / 2; ctx.beginPath(); ctx.moveTo(p[i - 1][0], p[i - 1][1]); ctx.lineTo(p[i][0], p[i][1]); ctx.stroke(); }
      } else {
        ctx.moveTo(p[0][0], p[0][1]);
        for (i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
        ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
        ctx.stroke();
      }
    } else if (it.t === 'text') {
      var lines = wrap(ctx, it), right = rtl(it.v);
      ctx.textBaseline = 'middle';
      ctx.direction = right ? 'rtl' : 'ltr';
      ctx.textAlign = right ? 'right' : 'left';
      lines.forEach(function (ln, n) { ctx.fillText(ln, right ? it.x + it.bw : it.x, it.y + (n + 0.5) * it.s * LINE); });
    } else if (it.t === 'image') {
      var img = imageOf && imageOf(it);
      if (img) ctx.drawImage(img, it.x, it.y, it.iw, it.ih);
    } else {
      var b = it.b;
      ctx.beginPath();
      if (it.t === 'rect') ctx.rect(Math.min(b[0], b[2]), Math.min(b[1], b[3]), Math.abs(b[2] - b[0]), Math.abs(b[3] - b[1]));
      else if (it.t === 'ellipse') ctx.ellipse((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.abs(b[2] - b[0]) / 2, Math.abs(b[3] - b[1]) / 2, 0, 0, Math.PI * 2);
      else { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[2], b[3]); }
      ctx.stroke();
      if (it.t === 'arrow') { ctx.beginPath(); head(it).forEach(function (q, n) { ctx[n ? 'lineTo' : 'moveTo'](q[0], q[1]); }); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }

  /* خطوط الورقة الفارغة: [x1,y1,x2,y2] أو نقاط [x,y]. */
  function paper(kind, w, h) {
    var out = [], v;
    if (kind === 'lined') for (v = 72; v < h - 30; v += 24) out.push([36, v, w - 36, v]);
    if (kind === 'grid') { for (v = 20; v < w; v += 20) out.push([v, 0, v, h]); for (v = 20; v < h; v += 20) out.push([0, v, w, v]); }
    if (kind === 'dots') for (var y = 20; y < h; y += 20) for (var x = 20; x < w; x += 20) out.push([x, y]);
    return out;
  }
  function paintPaper(ctx, kind, w, h) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b9c0cc'; ctx.strokeStyle = '#d5dbe5'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    paper(kind, w, h).forEach(function (q) { if (q.length === 2) ctx.fillRect(q[0] - 0.7, q[1] - 0.7, 1.4, 1.4); else { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); } });
    ctx.stroke();
  }

  /* للبحث: يوحّد أشكال الحروف العربية التي تخزنها بعض ملفات PDF. */
  function fold(s) {
    return String(s || '').normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
  }

  /* ملفات PDF العربية تخزن الحروف قطعًا مرتبة من اليسار كما تظهر. نعيد ترتيب كل سطر كما يُقرأ، ونتذكر مكان كل قطعة لنظلّل النتيجة.
     items: [{s, b:[x1,y1,x2,y2]}]، ويرجع {text, parts:[{i, n, b, r}]}: بداية القطعة وطولها داخل النص الموحّد. */
  var AR = /[\u0590-\u08ff\ufb1d-\ufefc]/, LAT = /[A-Za-z0-9\u00c0-\u024f\u0660-\u0669]/;
  function readable(items) {
    var rows = [], text = '', parts = [];
    items.forEach(function (it) {
      if (!it.s) return;
      var h = Math.max(4, it.b[3] - it.b[1]), row = null;
      for (var i = rows.length - 1; i >= 0 && i > rows.length - 6; i--) if (Math.abs(rows[i].y - it.b[3]) < h * 0.4) { row = rows[i]; break; }
      if (!row) rows.push(row = { y: it.b[3], h: h, list: [] });
      row.list.push(it);
    });
    var flip = function (list, inRun) { /* يعكس كل سلسلة متصلة من القطع المعاكسة لاتجاه السطر */
      for (var i = 0; i < list.length; i++) {
        if (!inRun.test(list[i].s)) continue;
        var end = i;
        for (var j = i + 1; j < list.length && (inRun.test(list[j].s) || !(AR.test(list[j].s) || LAT.test(list[j].s))); j++) if (inRun.test(list[j].s)) end = j;
        list.splice.apply(list, [i, end - i + 1].concat(list.slice(i, end + 1).reverse()));
        i = end;
      }
      return list;
    };
    rows.forEach(function (row) {
      var all = row.list.map(function (x) { return x.s; }).join(''), right = (all.match(/[\u0590-\u08ff\ufb1d-\ufefc]/g) || []).length * 2 > (all.match(/[A-Za-z\u00c0-\u024f]/g) || []).length;
      var list = row.list.sort(function (a, b) { return right ? b.b[0] - a.b[0] : a.b[0] - b.b[0]; }), last = null;
      flip(list, right ? LAT : AR);
      list.forEach(function (it) {
        var f = fold(it.s), gap = last ? Math.max(it.b[0] - last.b[2], last.b[0] - it.b[2]) : 0;
        if (gap > row.h * 0.25 && !/ $/.test(text)) text += ' ';
        if (/ $/.test(text) || !text) f = f.replace(/^ /, '');
        if (f) parts.push({ i: text.length, n: f.length, b: it.b, r: AR.test(it.s), s: it.s.normalize('NFKC') });
        text += f; last = it;
      });
      if (text && !/ $/.test(text)) text += ' ';
    });
    return { text: text, parts: parts };
  }
  /* النص الأصلي حول موضع، للعرض في النتائج. */
  function around(page, at, len) {
    var out = '', end = -1;
    page.parts.forEach(function (p) { if (p.i + p.n < at - 30 || p.i > at + len + 40) return; out += (end >= 0 && p.i > end ? ' ' : '') + p.s; end = p.i + p.n; });
    return out.trim().slice(0, 140);
  }
  /* مستطيلات كل ظهور للكلمة. */
  function findIn(page, q) {
    var out = [], at = -1;
    while (q && out.length < 300 && (at = page.text.indexOf(q, at + 1)) >= 0) {
      page.parts.forEach(function (p) {
        var a = Math.max(at, p.i), z = Math.min(at + q.length, p.i + p.n), w = p.b[2] - p.b[0];
        if (a >= z) return;
        var from = (a - p.i) / p.n * w, to = (z - p.i) / p.n * w;
        out.push(p.r ? [p.b[2] - to, p.b[1], p.b[2] - from, p.b[3]] : [p.b[0] + from, p.b[1], p.b[0] + to, p.b[3]]);
      });
    }
    return out;
  }

  var api = { readable: readable, findIn: findIn, around: around, PENS: PENS, SHAPES: SHAPES, FONT: FONT, LINE: LINE, encode: encode, decode: decode, box: box, boxAll: boxAll, lasso: lasso, pick: pick, erase: erase, move: move, snap: snap, rtl: rtl, wrap: wrap, head: head, paint: paint, paper: paper, paintPaper: paintPaper, fold: fold };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BookCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
