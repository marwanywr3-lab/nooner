/* يخرج الدفتر ملف PDF: صفحات الملف الأصلي كما هي، وفوقها الكتابة خطوطًا حقيقية لا صورة.
   النص المكتوب والصور تُضاف صورًا، لأن الخطوط العربية لا تُشكَّل داخل الملف. */
(function (root) {
  'use strict';
  var K = root.BookCore, libP = null;
  function lib() {
    return libP || (libP = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = 'vendor/pdf/pdf-lib.min.js?v=1';
      s.onload = function () { resolve(root.PDFLib); };
      s.onerror = function () { libP = null; reject(new Error('noLib')); };
      document.head.appendChild(s);
    }));
  }
  function invert(m) { var d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; }
  function bytes(canvas, type) { return new Promise(function (ok, no) { canvas.toBlob(function (b) { if (b) b.arrayBuffer().then(ok, no); else no(new Error('blob')); }, type, 0.9); }); }
  function load(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  /* هل فيه شفافية؟ وإلا JPEG أصغر بكثير. */
  async function raster(it) {
    var b = K.box(it), w = b[2] - b[0], h = b[3] - b[1], k = it.t === 'text' ? 3 : 1, c = document.createElement('canvas');
    if (it.t === 'image') {
      var im = await load(it.src);
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext('2d').drawImage(im, 0, 0);
      return { data: await bytes(c, /^data:image\/jpeg/.test(it.src) ? 'image/jpeg' : 'image/png'), jpg: /^data:image\/jpeg/.test(it.src), at: [b[0], b[1], w, h] };
    }
    k = Math.min(k, 4000 / w, 4000 / h);
    c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    var x = c.getContext('2d');
    x.setTransform(k, 0, 0, k, -b[0] * k, -b[1] * k);
    K.paint(x, it);
    return { data: await bytes(c, 'image/png'), at: [b[0], b[1], w, h] };
  }

  /* مسار العنصر بأوامر PDF. */
  function path(P, it) {
    var ops = [], b = it.b, p = it.p, q = function (x0, y0, cx, cy, x, y) { ops.push(P.appendBezierCurve(x0 + (cx - x0) * 2 / 3, y0 + (cy - y0) * 2 / 3, x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3, x, y)); };
    var oval = function (cx, cy, rx, ry) {
      var k = 0.5523, m = P.appendBezierCurve;
      ops.push(P.moveTo(cx + rx, cy), m(cx + rx, cy + ry * k, cx + rx * k, cy + ry, cx, cy + ry), m(cx - rx * k, cy + ry, cx - rx, cy + ry * k, cx - rx, cy), m(cx - rx, cy - ry * k, cx - rx * k, cy - ry, cx, cy - ry), m(cx + rx * k, cy - ry, cx + rx, cy - ry * k, cx + rx, cy));
    };
    if (p && p.length === 1) { oval(p[0][0], p[0][1], (p[0][2] || it.w) / 2, (p[0][2] || it.w) / 2); ops.push(P.fill()); return ops; }
    if (it.t === 'brush') {
      for (var i = 1; i < p.length; i++) ops.push(P.setLineWidth(((p[i - 1][2] || it.w) + (p[i][2] || it.w)) / 2), P.moveTo(p[i - 1][0], p[i - 1][1]), P.lineTo(p[i][0], p[i][1]), P.stroke());
      return ops;
    }
    if (p) {
      var x = p[0][0], y = p[0][1];
      ops.push(P.moveTo(x, y));
      for (var j = 1; j < p.length - 1; j++) { var mx = (p[j][0] + p[j + 1][0]) / 2, my = (p[j][1] + p[j + 1][1]) / 2; q(x, y, p[j][0], p[j][1], mx, my); x = mx; y = my; }
      ops.push(P.lineTo(p[p.length - 1][0], p[p.length - 1][1]), P.stroke());
      return ops;
    }
    if (it.t === 'ellipse') oval((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, Math.abs(b[2] - b[0]) / 2, Math.abs(b[3] - b[1]) / 2);
    else if (it.t === 'rect') ops.push(P.moveTo(b[0], b[1]), P.lineTo(b[2], b[1]), P.lineTo(b[2], b[3]), P.lineTo(b[0], b[3]), P.closePath());
    else ops.push(P.moveTo(b[0], b[1]), P.lineTo(b[2], b[3]));
    ops.push(P.stroke());
    if (it.t === 'arrow') { K.head(it).forEach(function (z, n) { ops.push(n ? P.lineTo(z[0], z[1]) : P.moveTo(z[0], z[1])); }); ops.push(P.closePath(), P.fill()); }
    return ops;
  }

  async function draw(P, out, pg, items, m) {
    if (!items.length) return;
    var states = {};
    pg.pushOperators(P.pushGraphicsState(), P.concatTransformationMatrix.apply(null, m), P.setLineJoin(P.LineJoinStyle.Round));
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.t === 'text' || it.t === 'image') {
        var r = await raster(it), img = r.jpg ? await out.embedJpg(r.data) : await out.embedPng(r.data), name = pg.node.newXObject('NI', img.ref);
        pg.pushOperators(P.pushGraphicsState(), P.concatTransformationMatrix(r.at[2], 0, 0, -r.at[3], r.at[0], r.at[1] + r.at[3]), P.drawObject(name), P.popGraphicsState());
        continue;
      }
      var a = it.p ? K.PENS[it.t].alpha : 1, rgb = [1, 3, 5].map(function (n) { return parseInt(it.c.slice(n, n + 2), 16) / 255; });
      if (!states[a]) states[a] = pg.node.newExtGState('NG', out.context.obj({ Type: 'ExtGState', ca: a, CA: a }));
      var ops = [P.setGraphicsState(states[a]), P.setStrokingRgbColor(rgb[0], rgb[1], rgb[2]), P.setFillingRgbColor(rgb[0], rgb[1], rgb[2]), P.setLineWidth(it.w), P.setLineCap(it.t === 'highlighter' ? P.LineCapStyle.Butt : P.LineCapStyle.Round)].concat(path(P, it));
      pg.pushOperators.apply(pg, ops);
    }
    pg.pushOperators(P.popGraphicsState());
  }

  /* from.file(fid) الملف الأصلي، from.doc(fid) نسخته المفتوحة في القارئ. */
  async function make(book, inkOf, from) {
    var P = await lib(), out = await P.PDFDocument.create(), copies = {};
    for (var f = 0; f < book.f.length; f++) {
      var fid = book.f[f].id, need = book.s.filter(function (s) { return s.f === fid; });
      if (!need.length) continue;
      var pdf = await from.doc(fid);
      try {
        var src = await P.PDFDocument.load(await (await from.file(fid)).arrayBuffer()), pages = await out.copyPages(src, need.map(function (s) { return s.n - 1; }));
        need.forEach(function (s, i) { copies[s.id] = { pg: pages[i], pdf: pdf }; });
      } catch (e) { need.forEach(function (s) { copies[s.id] = { pdf: pdf }; }); } /* ملف لا تقدر المكتبة على نسخه: نضيف صفحاته صورًا */
    }
    for (var i = 0; i < book.s.length; i++) {
      var s = book.s[i], c = copies[s.id], m = [1, 0, 0, -1, 0, s.h], pg;
      if (c && c.pg) {
        pg = out.addPage(c.pg);
        m = invert((await c.pdf.getPage(s.n)).getViewport({ scale: 1 }).transform);
      } else {
        pg = out.addPage([s.w, s.h]);
        if (c) {
          var view = await c.pdf.getPage(s.n), cv = document.createElement('canvas'), k = 2;
          cv.width = Math.round(s.w * k); cv.height = Math.round(s.h * k);
          await view.render({ canvas: cv, viewport: view.getViewport({ scale: k }) }).promise;
          pg.drawImage(await out.embedJpg(await bytes(cv, 'image/jpeg')), { x: 0, y: 0, width: s.w, height: s.h });
        } else {
          var dots = s.k === 'dots', ops = [P.pushGraphicsState(), P.setLineWidth(dots ? 1.4 : 0.7), dots ? P.setStrokingRgbColor(0.725, 0.753, 0.8) : P.setStrokingRgbColor(0.835, 0.859, 0.898), P.setLineCap(dots ? P.LineCapStyle.Round : P.LineCapStyle.Butt)];
          K.paper(s.k, s.w, s.h).forEach(function (q) { ops.push(P.moveTo(q[0], s.h - q[1]), P.lineTo(q.length === 2 ? q[0] : q[2], s.h - (q.length === 2 ? q[1] : q[3]))); });
          pg.pushOperators.apply(pg, ops.concat([P.stroke(), P.popGraphicsState()]));
        }
      }
      await draw(P, out, pg, inkOf(s.id), m);
    }
    return out.save();
  }

  root.BookExport = { make: make };
})(window);
