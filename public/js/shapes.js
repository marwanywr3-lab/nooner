/* التعرف على الأشكال المرسومة باليد: خط، سهم، دائرة، بيضاوي، مستطيل، مثلث، معين، نجمة.
   حساب هندسي على الجهاز فقط. detect تأخذ خطوطًا كل منها [[x,y],...] وترجع الشكل أو null. */
(function (root) {
  'use strict';

  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function length(p) { var n = 0; for (var i = 1; i < p.length; i++) n += dist(p[i - 1], p[i]); return n; }
  function box(p) {
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    p.forEach(function (q) { x1 = Math.min(x1, q[0]); y1 = Math.min(y1, q[1]); x2 = Math.max(x2, q[0]); y2 = Math.max(y2, q[1]); });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function toLine(q, a, b) {
    var l = dist(a, b);
    return l ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / l : dist(q, a);
  }
  /* تبسيط الخط إلى زواياه الرئيسية. */
  function simplify(p, eps) {
    if (p.length < 3) return p.slice();
    var far = 0, at = 0, a = p[0], b = p[p.length - 1], closed = dist(a, b) < eps;
    for (var i = 1; i < p.length - 1; i++) { var d = closed ? dist(p[i], a) : toLine(p[i], a, b); if (d > far) { far = d; at = i; } }
    if (far <= eps) return [a, b];
    return simplify(p.slice(0, at + 1), eps).slice(0, -1).concat(simplify(p.slice(at), eps));
  }
  /* الزاوية الداخلية عند b بالدرجات: 180 يعني استقامة. */
  function angle(a, b, c) {
    var x = Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.atan2(c[1] - b[1], c[0] - b[0]);
    x = Math.abs(x) * 180 / Math.PI;
    return x > 180 ? 360 - x : x;
  }
  function resample(p, step) {
    var out = [p[0]], last = p[0];
    for (var i = 1; i < p.length; i++) {
      var d = dist(last, p[i]);
      while (d >= step) {
        last = [last[0] + (p[i][0] - last[0]) * step / d, last[1] + (p[i][1] - last[1]) * step / d];
        out.push(last);
        d = dist(last, p[i]);
      }
    }
    if (dist(last, p[p.length - 1]) > step / 4) out.push(p[p.length - 1]);
    return out;
  }

  function line(p) {
    var a = p[0], b = p[p.length - 1], l = dist(a, b), off = 0;
    if (!l || length(p) > l * 1.15) return null;
    p.forEach(function (q) { off = Math.max(off, toLine(q, a, b)); });
    return off <= Math.max(2, l * 0.07) ? { type: 'line', a: a, b: b } : null;
  }
  /* خط شبه أفقي أو عمودي يصير مستقيمًا تمامًا. */
  function straighten(a, b) {
    var dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    if (dy < dx * 0.12) return [[a[0], my], [b[0], my]];
    if (dx < dy * 0.12) return [[mx, a[1]], [mx, b[1]]];
    return [a, b];
  }

  /* الرأس: كل النقاط قريبة من الطرف، وموزعة على جانبي الساق، وراجعة نحوها. */
  function head(tail, tip, pts) {
    var l = dist(tail, tip), left = 0, right = 0, ux = (tip[0] - tail[0]) / l, uy = (tip[1] - tail[1]) / l;
    for (var i = 0; i < pts.length; i++) {
      var dx = pts[i][0] - tip[0], dy = pts[i][1] - tip[1], along = dx * ux + dy * uy, side = dx * uy - dy * ux;
      if (Math.hypot(dx, dy) > l * 0.6 || along > l * 0.14) return false;
      if (side > left) left = side;
      if (-side > right) right = -side;
    }
    return left > l * 0.05 && right > l * 0.05 && left < right * 4 && right < left * 4;
  }
  function arrow(strokes) {
    var all, i;
    if (strokes.length === 1) {
      var p = strokes[0], b = box(p), c = simplify(p, Math.hypot(b.w, b.h) * 0.05);
      if (c.length < 4 || c.length > 7) return null;
      var shaft = dist(c[0], c[1]);
      if (shaft < Math.hypot(b.w, b.h) * 0.6 || length(c) - shaft < shaft * 0.25) return null;
      for (i = 0; i < p.length && p[i] !== c[1]; i++) { /* نصل إلى رأس السهم */ }
      return head(c[0], c[1], p.slice(i)) ? { type: 'arrow', a: c[0], b: c[1] } : null;
    }
    if (strokes.length > 3) return null;
    var order = strokes.slice().sort(function (x, y) { return length(y) - length(x); }), main = line(order[0]);
    if (!main) return null;
    all = order.slice(1).reduce(function (o, s) { return o.concat(s); }, []);
    if (head(main.a, main.b, all)) return { type: 'arrow', a: main.a, b: main.b };
    if (head(main.b, main.a, all)) return { type: 'arrow', a: main.b, b: main.a };
    return null;
  }

  /* أضلاع مرسومة بخطوط منفصلة: نوصلها إذا تقاربت أطرافها. */
  function chain(strokes) {
    if (strokes.length === 1) return strokes[0];
    var left = strokes.slice(1), path = strokes[0].slice(), total = strokes.reduce(function (n, s) { return n + length(s); }, 0);
    while (left.length) {
      var end = path[path.length - 1], best = -1, flip = false, d = total * 0.09;
      left.forEach(function (s, i) {
        if (dist(end, s[0]) < d) { d = dist(end, s[0]); best = i; flip = false; }
        if (dist(end, s[s.length - 1]) < d) { d = dist(end, s[s.length - 1]); best = i; flip = true; }
      });
      if (best < 0) { if (path.turned) return null; path.reverse(); path.turned = true; continue; }
      var next = left.splice(best, 1)[0];
      path = path.concat(flip ? next.slice().reverse() : next);
    }
    return path;
  }

  function corners(p, size) {
    var c = simplify(p, size * 0.06), changed = true;
    if (c.length > 2 && dist(c[0], c[c.length - 1]) < size * 0.28) {
      /* بداية الشكل ونهايته زاوية واحدة، أو طرف زائد تجاوزها. */
      var a = c[0], z = c[c.length - 1];
      c = c.slice(1, -1);
      c.unshift([(a[0] + z[0]) / 2, (a[1] + z[1]) / 2]);
    }
    while (changed && c.length > 3) {
      changed = false;
      for (var i = 0; i < c.length; i++) {
        var before = c[(i + c.length - 1) % c.length], after = c[(i + 1) % c.length];
        if (dist(c[i], after) < size * 0.12) { c[i] = [(c[i][0] + after[0]) / 2, (c[i][1] + after[1]) / 2]; c.splice((i + 1) % c.length, 1); changed = true; break; }
        if (angle(before, c[i], after) > 152) { c.splice(i, 1); changed = true; break; }
      }
    }
    return c;
  }

  function fitsEllipse(p, b) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2, off = 0, most = 0, turn = 0, prev = null;
    p.forEach(function (q) {
      var x = (q[0] - cx) / (b.w / 2), y = (q[1] - cy) / (b.h / 2), r = Math.abs(Math.hypot(x, y) - 1), a = Math.atan2(y, x);
      off += r; most = Math.max(most, r);
      if (prev !== null) { var d = a - prev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; turn += d; }
      prev = a;
    });
    turn = Math.abs(turn);
    return off / p.length < 0.085 && most < 0.32 && turn > 5.2 && turn < 8.2;
  }

  /* نجمة: محيط بعشر زوايا (بعيد ثم قريب)، أو خمسة خطوط متقاطعة. */
  function isStar(c, b) {
    var cx = 0, cy = 0;
    c.forEach(function (q) { cx += q[0] / c.length; cy += q[1] / c.length; });
    if (c.length === 5) {
      return c.every(function (q, i) { return angle(c[(i + 4) % 5], q, c[(i + 1) % 5]) < 62; }) && Math.min(b.w, b.h) > Math.max(b.w, b.h) * 0.5;
    }
    if (c.length < 9 || c.length > 11) return false;
    var r = c.map(function (q) { return Math.hypot(q[0] - cx, q[1] - cy); }), swaps = 0;
    var mid = (Math.max.apply(0, r) + Math.min.apply(0, r)) / 2;
    r.forEach(function (v, i) { if ((v > mid) !== (r[(i + 1) % r.length] > mid)) swaps++; });
    return swaps >= 8 && Math.min.apply(0, r) < Math.max.apply(0, r) * 0.75;
  }

  /* قلب: ثلمة في منتصف الأعلى، ويضيق حتى رأس واحد في الأسفل. */
  function isHeart(p, b) {
    var top = [], low = [], i, k, n = 20;
    for (i = 0; i < n; i++) { top.push(Infinity); low.push(-Infinity); }
    p.forEach(function (q) { k = Math.min(n - 1, Math.floor((q[0] - b.x) / b.w * n)); top[k] = Math.min(top[k], q[1]); low[k] = Math.max(low[k], q[1]); });
    var notch = -Infinity, at = 0;
    for (i = 6; i < 14; i++) if (top[i] < Infinity && top[i] > notch) { notch = top[i]; at = i; }
    var left = Math.min.apply(0, top.slice(0, at)), right = Math.min.apply(0, top.slice(at + 1));
    var depth = notch - Math.max(left, right);
    if (depth < b.h * 0.1 || depth > b.h * 0.65) return false;
    function span(from, to) {
      var xs = p.filter(function (q) { var y = (q[1] - b.y) / b.h; return y >= from && y < to; }).map(function (q) { return q[0]; });
      return xs.length ? [Math.min.apply(0, xs), Math.max.apply(0, xs)] : [0, 0];
    }
    var foot = span(0.86, 1.01), belly = span(0.2, 0.5), mid = (foot[0] + foot[1]) / 2;
    return foot[1] - foot[0] < b.w * 0.5 && belly[1] - belly[0] > b.w * 0.8 && Math.abs(mid - (b.x + b.w / 2)) < b.w * 0.24;
  }

  function closedShape(raw) {
    var b = box(raw), size = Math.hypot(b.w, b.h), total = length(raw);
    if (Math.min(b.w, b.h) < size * 0.12 || dist(raw[0], raw[raw.length - 1]) > Math.min(total * 0.14, size * 0.36)) return null;
    var p = resample(raw, size / 60), out = { x: b.x, y: b.y, w: b.w, h: b.h };
    if (fitsEllipse(p, b)) {
      if (Math.max(b.w, b.h) < Math.min(b.w, b.h) * 1.25) { var d = (b.w + b.h) / 2; out.x += (b.w - d) / 2; out.y += (b.h - d) / 2; out.w = out.h = d; }
      out.type = 'ellipse'; out.up = true;
      return out;
    }
    if (total < (b.w + b.h) * 2.6 && isHeart(p, b)) { out.type = 'heart'; return out; }
    var c = corners(p, size);
    if (isStar(c, b)) { out.type = 'star'; out.up = true; return out; }
    if (total > (b.w + b.h) * 2.4) return null;
    if (c.length === 3) {
      if (Math.min.apply(0, c.map(function (q, i) { return angle(c[(i + 2) % 3], q, c[(i + 1) % 3]); })) < 14) return null;
      out.type = 'triangle';
      /* ضلع أفقي تحت ورأس فوق منتصفه: مثلث عادي يقدر اللوح يمثله. */
      var s = c.slice().sort(function (m, n) { return m[1] - n[1]; });
      out.up = Math.abs(s[1][1] - s[2][1]) < b.h * 0.18 && Math.abs(s[0][0] - (b.x + b.w / 2)) < b.w * 0.16;
      out.pts = out.up ? [[b.x + b.w / 2, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]] : c;
      return out;
    }
    if (c.length !== 4) return null;
    var mids = [[b.x + b.w / 2, b.y], [b.x + b.w, b.y + b.h / 2], [b.x + b.w / 2, b.y + b.h], [b.x, b.y + b.h / 2]];
    if (mids.every(function (m) { return c.some(function (q) { return Math.abs(q[0] - m[0]) < b.w * 0.2 && Math.abs(q[1] - m[1]) < b.h * 0.2; }); })) {
      out.type = 'diamond'; out.up = true;
      return out;
    }
    if (!c.every(function (q, i) { var a = angle(c[(i + 3) % 4], q, c[(i + 1) % 4]); return a > 66 && a < 114; })) return null;
    /* مستطيل مائل قليلًا يستقيم، والمائل كثيرًا يبقى بميله. */
    var tilt = Math.abs(Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]) * 180 / Math.PI) % 90;
    out.type = 'rect'; out.up = Math.min(tilt, 90 - tilt) < 14;
    if (out.up) {
      var xs = c.map(function (q) { return q[0]; }).sort(function (m, n) { return m - n; }), ys = c.map(function (q) { return q[1]; }).sort(function (m, n) { return m - n; });
      out.x = (xs[0] + xs[1]) / 2; out.y = (ys[0] + ys[1]) / 2; out.w = (xs[2] + xs[3]) / 2 - out.x; out.h = (ys[2] + ys[3]) / 2 - out.y;
      if (Math.max(out.w, out.h) < Math.min(out.w, out.h) * 1.12) { var m = (out.w + out.h) / 2; out.x += (out.w - m) / 2; out.y += (out.h - m) / 2; out.w = out.h = m; }
    } else {
      var ux = c[1][0] - c[0][0] + c[2][0] - c[3][0], uy = c[1][1] - c[0][1] + c[2][1] - c[3][1], ul = Math.hypot(ux, uy);
      var w = ul / 2, h = (dist(c[1], c[2]) + dist(c[3], c[0])) / 2, cx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, cy = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4;
      ux /= ul; uy /= ul;
      out.pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return [cx + k[0] * ux * w / 2 - k[1] * uy * h / 2, cy + k[0] * uy * w / 2 + k[1] * ux * h / 2]; });
    }
    return out;
  }

  function detect(strokes) {
    strokes = strokes.map(function (s) { return s.map(function (q) { return [q[0], q[1]]; }); }).filter(function (s) { return s.length > 1; });
    if (!strokes.length || strokes.length > 4) return null;
    var found = arrow(strokes), l;
    if (!found && strokes.length === 1) found = line(strokes[0]);
    if (found) { l = straighten(found.a, found.b); found.a = l[0]; found.b = l[1]; found.up = true; return found; }
    if (strokes.length > 1 && !strokes.every(function (s) { return simplify(s, Math.hypot(box(s).w, box(s).h) * 0.08).length < 5; })) return null;
    var path = chain(strokes);
    return path ? closedShape(path) : null;
  }

  /* الشكل كخطوط قلم. الزاوية تتكرر نقطتها كي يمر بها الرسم الناعم حادة. */
  function toStrokes(s) {
    var out, i, r = function (q) { return [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]; };
    function poly(p) { var o = []; p.concat([p[0]]).forEach(function (q) { o.push(q, q); }); return [o]; }
    if (s.type === 'line') out = [[s.a, s.b]];
    else if (s.type === 'arrow') {
      var a = Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]), n = Math.min(26, Math.max(9, dist(s.a, s.b) * 0.22));
      var wing = function (k) { return [s.b[0] - n * Math.cos(a + k), s.b[1] - n * Math.sin(a + k)]; };
      out = [[s.a, s.b], [wing(0.5), s.b, s.b, wing(-0.5)]];
    } else if (s.type === 'ellipse') {
      var e = [];
      for (i = 0; i <= 48; i++) e.push([s.x + s.w / 2 + Math.cos(i * Math.PI / 24) * s.w / 2, s.y + s.h / 2 + Math.sin(i * Math.PI / 24) * s.h / 2]);
      out = [e];
    } else if (s.type === 'heart') {
      var hp = [];
      for (i = 0; i <= 48; i++) {
        var g = i * Math.PI / 24, hy = 13 * Math.cos(g) - 5 * Math.cos(2 * g) - 2 * Math.cos(3 * g) - Math.cos(4 * g);
        var pt = [s.x + s.w / 2 + Math.pow(Math.sin(g), 3) * s.w / 2, s.y + (11.95 - hy) / 28.95 * s.h];
        hp.push(pt);
        if (i % 24 === 0) hp.push(pt);
      }
      out = [hp];
    } else if (s.type === 'star') {
      var st = [];
      for (i = 0; i < 10; i++) { var k = i % 2 ? 0.42 : 1, t = -Math.PI / 2 + i * Math.PI / 5; st.push([s.x + s.w / 2 + Math.cos(t) * s.w / 2 * k, s.y + s.h / 2 + Math.sin(t) * s.h / 2 * k]); }
      out = poly(st);
    } else if (s.type === 'diamond') out = poly([[s.x + s.w / 2, s.y], [s.x + s.w, s.y + s.h / 2], [s.x + s.w / 2, s.y + s.h], [s.x, s.y + s.h / 2]]);
    else out = poly(s.pts || [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]]);
    return out.map(function (p) { return p.map(r); });
  }

  var api = { detect: detect, toStrokes: toStrokes, box: box, length: length, simplify: simplify };
  root.NoonerShapes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
