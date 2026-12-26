/* اللوح: مساحة لا نهائية فيها ستكي نوتس وأشكال وموصّلات ونص وصور ورسم حر.
   البيانات في page.board = { items, conns, vx, vy, z } وتتحقق منها Core.cleanBoard.
   عناصر الـ HTML (ستكي، أشكال، نص، صور) في طبقة، وفوقها طبقة SVG للخطوط والأسهم والرسم والموصّلات والتحديد. */
(function (root) {
  'use strict';

  var C = root.Core, B = root.NoonerBlocks, t = function (k, v) { return root.I18n.t(k, v); };
  var section = document.getElementById('board');
  if (!section) return;
  var el = B.el;
  var NS = 'http://www.w3.org/2000/svg';

  var PALETTE = ['#f0efed', '#1d1d1d', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899'];
  var PENS = { pen: { mult: 1, alpha: 1, cap: 'round' }, pencil: { mult: 0.7, alpha: 0.7, cap: 'round' }, marker: { mult: 2.6, alpha: 0.88, cap: 'round' }, highlighter: { mult: 6, alpha: 0.32, cap: 'butt' }, brush: { mult: 1.6, alpha: 1, cap: 'round' } };
  var HTML_TYPES = ['sticky', 'rect', 'ellipse', 'triangle', 'diamond', 'star', 'text', 'image'];
  var SHAPE_TYPES = ['rect', 'ellipse', 'triangle', 'diamond', 'star'];
  var TOOLS = [
    ['select', 'mouse-pointer-2', 'w_toolSelect', 'v'], ['hand', 'hand', 'w_toolHand', 'h'], null,
    ['sticky', 'sticky-note', 'w_toolSticky', 's'], ['text', 'type', 'w_toolText', 't'], null,
    ['rect', 'square', 'w_toolRect', 'r'], ['ellipse', 'circle', 'w_toolEllipse', 'o'], ['triangle', 'triangle', 'w_toolTriangle', ''],
    ['diamond', 'diamond', 'w_toolDiamond', 'd'], ['star', 'star', 'w_toolStar', ''], ['arrow', 'arrow-right', 'w_toolArrow', 'a'], ['line', 'minus', 'w_toolLine', 'l'], null,
    ['pen', 'pencil', 'w_toolPen', 'p'], ['laser', 'laser', 'w_toolLaser', 'k'], ['eraser', 'eraser', 'w_toolEraser', 'e'], ['connect', 'link', 'w_toolConnect', 'c'], ['image', 'image', 'w_toolImage', 'i']
  ];

  var page = null, board = null;
  var tool = 'select', sel = [], selConn = null, editing = null;
  var hist = [], redo = [], clip = null;
  var style = { c: '#3b82f6', sc: '#eab308', sw: 3, f: true, pen: 'pen', pc: '' };
  var gesture = null, pointers = {}, space = false, held = null;
  var built = false;
  var vp, world, itemsEl, svg, gOverlay, gConn, gShapes, marquee, titleInput, toolbar, styleBar, hint, zoomLabel;
  var domHtml = {}, domSvg = {};

  /* ---------- أدوات صغيرة ---------- */

  function S(tag, attrs, kids) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (k) { n.appendChild(k); });
    return n;
  }
  function theme() { return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
  function penColor() { return style.pc || (theme() === 'light' ? '#1d1d1d' : '#f0efed'); }
  function textColor() { return theme() === 'light' ? '#1d1d1d' : '#f0efed'; }
  function rgb(hex) { return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]; }
  function pastel(hex) { var c = rgb(hex); return 'rgb(' + c.map(function (v) { return Math.round(v + (255 - v) * 0.58); }).join(',') + ')'; }
  function byId(id) { for (var i = 0; i < board.items.length; i++) if (board.items[i].id === id) return board.items[i]; return null; }
  function maxZ() { return board.items.reduce(function (m, i) { return Math.max(m, i.z); }, 0); }
  function snap() { return JSON.stringify({ items: board.items, conns: board.conns }); }
  function restore(s) { var o = JSON.parse(s); board.items = o.items; board.conns = o.conns; sel = sel.filter(function (id) { return byId(id); }); selConn = null; renderAll(); persist(); }
  function persist() { root.Nooner.touch(); hint.hidden = board.items.length > 0; }
  function commit(before) {
    if (snap() === before) return;
    hist.push(before);
    if (hist.length > 80) hist.shift();
    redo = [];
    persist();
  }
  function api() { return { touch: root.Nooner.touch, remember: function () {}, toast: root.Nooner.toast }; }

  /* ---------- هندسة العناصر ---------- */

  function bboxPts(p) {
    var x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    p.forEach(function (q) { x1 = Math.min(x1, q[0]); y1 = Math.min(y1, q[1]); x2 = Math.max(x2, q[0]); y2 = Math.max(y2, q[1]); });
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function box(it) {
    if (it.t === 'draw') return bboxPts(it.p);
    if (it.t === 'line' || it.t === 'arrow') return { x: Math.min(it.x, it.x + it.w), y: Math.min(it.y, it.y + it.h), w: Math.abs(it.w), h: Math.abs(it.h) };
    return { x: it.x, y: it.y, w: it.w, h: it.h };
  }
  function allBox(items) {
    var b = items.map(box);
    var x1 = Math.min.apply(0, b.map(function (q) { return q.x; })), y1 = Math.min.apply(0, b.map(function (q) { return q.y; }));
    var x2 = Math.max.apply(0, b.map(function (q) { return q.x + q.w; })), y2 = Math.max.apply(0, b.map(function (q) { return q.y + q.h; }));
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function toWorld(e) {
    var r = vp.getBoundingClientRect();
    return { x: (e.clientX - r.left - board.vx) / board.z, y: (e.clientY - r.top - board.vy) / board.z };
  }
  /* نقطة تقاطع الخط من مركز المربع نحو النقطة المعطاة مع حدّه. */
  function edge(b, to) {
    var cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = to.x - cx, dy = to.y - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    var k = Math.min(dx ? (b.w / 2) / Math.abs(dx) : Infinity, dy ? (b.h / 2) / Math.abs(dy) : Infinity);
    return { x: cx + dx * k, y: cy + dy * k };
  }

  /* ---------- الرسم: عناصر HTML ---------- */

  function shapeSvg(it) {
    var w = it.w, h = it.h, i = it.sw / 2, stroke = it.c, fill = it.f ? it.c + '40' : 'none';
    var s = S('svg', { class: 'bi-shape', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h });
    var a = { fill: fill, stroke: stroke, 'stroke-width': it.sw, 'stroke-linejoin': 'round' };
    var shape;
    if (it.t === 'rect') shape = S('rect', Object.assign({ x: i, y: i, width: w - it.sw, height: h - it.sw, rx: 10 }, a));
    else if (it.t === 'ellipse') shape = S('ellipse', Object.assign({ cx: w / 2, cy: h / 2, rx: w / 2 - i, ry: h / 2 - i }, a));
    else {
      var pts;
      if (it.t === 'triangle') pts = [[w / 2, i], [w - i, h - i], [i, h - i]];
      else if (it.t === 'diamond') pts = [[w / 2, i], [w - i, h / 2], [w / 2, h - i], [i, h / 2]];
      else {
        pts = [];
        for (var k = 0; k < 10; k++) {
          var r = k % 2 ? 0.42 : 1, ang = -Math.PI / 2 + k * Math.PI / 5;
          pts.push([w / 2 + Math.cos(ang) * (w / 2 - i) * r, h / 2 + Math.sin(ang) * (h / 2 - i) * r]);
        }
      }
      shape = S('polygon', Object.assign({ points: pts.map(function (q) { return q[0] + ',' + q[1]; }).join(' ') }, a));
    }
    s.appendChild(shape);
    return s;
  }

  function htmlItem(it) {
    var d = el('div', { class: 'bi bi-' + it.t + (sel.indexOf(it.id) >= 0 ? ' sel' : '') + (it.lk ? ' lk' : ''), 'data-id': it.id });
    d.style.left = it.x + 'px'; d.style.top = it.y + 'px'; d.style.width = it.w + 'px'; d.style.height = it.h + 'px';
    if (it.t === 'sticky') d.style.background = pastel(it.c);
    if (it.t === 'image') {
      d.appendChild(el('img', { src: it.src, alt: '', draggable: 'false' }));
      return d;
    }
    if (SHAPE_TYPES.indexOf(it.t) >= 0) d.appendChild(shapeSvg(it));
    var tx = el('div', { class: 'bi-text', dir: 'auto' });
    tx.textContent = it.tx || '';
    if (it.t === 'text') { tx.style.fontSize = (it.fs || 20) + 'px'; tx.style.color = it.tc || 'var(--text)'; }
    else if (it.t === 'sticky') tx.style.color = '#1d1d1d';
    d.appendChild(tx);
    return d;
  }

  /* ---------- الرسم: عناصر SVG ---------- */

  function strokePath(it) {
    var spec = PENS[it.tool] || PENS.pen, p = it.p, g = S('g', { 'data-id': it.id, class: 'bs' });
    var vis = S('g', { fill: 'none', stroke: it.c, 'stroke-linecap': spec.cap, 'stroke-linejoin': 'round', opacity: spec.alpha, 'pointer-events': 'none' });
    if (p.length === 1) vis.appendChild(S('circle', { cx: p[0][0], cy: p[0][1], r: (p[0][2] || it.sw) / 2, fill: it.c, stroke: 'none' }));
    else if (it.tool === 'brush') {
      for (var i = 1; i < p.length; i++) vis.appendChild(S('line', { x1: p[i - 1][0], y1: p[i - 1][1], x2: p[i][0], y2: p[i][1], 'stroke-width': ((p[i - 1][2] || it.sw) + (p[i][2] || it.sw)) / 2 }));
    } else {
      var d = 'M' + p[0][0] + ' ' + p[0][1];
      for (var j = 1; j < p.length - 1; j++) d += ' Q' + p[j][0] + ' ' + p[j][1] + ' ' + (p[j][0] + p[j + 1][0]) / 2 + ' ' + (p[j][1] + p[j + 1][1]) / 2;
      d += ' L' + p[p.length - 1][0] + ' ' + p[p.length - 1][1];
      vis.appendChild(S('path', { d: d, 'stroke-width': it.sw }));
    }
    g.appendChild(vis);
    var hit = S('polyline', { points: p.map(function (q) { return q[0] + ',' + q[1]; }).join(' '), fill: 'none', stroke: 'transparent', 'stroke-width': Math.max(it.sw, 14 / board.z), 'pointer-events': 'stroke', 'stroke-linejoin': 'round' });
    g.appendChild(hit);
    return g;
  }

  function arrowHead(x1, y1, x2, y2, size, color) {
    var a = Math.atan2(y2 - y1, x2 - x1), s = size;
    return S('polygon', { points: [[x2, y2], [x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)], [x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)]].map(function (q) { return q.join(','); }).join(' '), fill: color, 'pointer-events': 'none' });
  }

  function lineItem(it) {
    var g = S('g', { 'data-id': it.id, class: 'bs' });
    var x2 = it.x + it.w, y2 = it.y + it.h;
    g.appendChild(S('line', { x1: it.x, y1: it.y, x2: x2, y2: y2, stroke: it.c, 'stroke-width': it.sw, 'stroke-linecap': 'round', 'pointer-events': 'none' }));
    if (it.t === 'arrow') g.appendChild(arrowHead(it.x, it.y, x2, y2, 8 + it.sw * 2, it.c));
    g.appendChild(S('line', { x1: it.x, y1: it.y, x2: x2, y2: y2, stroke: 'transparent', 'stroke-width': Math.max(it.sw, 14 / board.z), 'pointer-events': 'stroke' }));
    return g;
  }

  function renderConns() {
    gConn.textContent = '';
    board.conns.forEach(function (c) {
      var a = byId(c.a), b = byId(c.b);
      if (!a || !b) return;
      var ba = box(a), bb = box(b);
      var p1 = edge(ba, { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 }), p2 = edge(bb, { x: ba.x + ba.w / 2, y: ba.y + ba.h / 2 });
      var g = S('g', { 'data-conn': c.id, class: 'bc' + (selConn === c.id ? ' sel' : '') });
      g.appendChild(S('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: c.c, 'stroke-width': 2.5, 'pointer-events': 'none' }));
      if (c.ar) g.appendChild(arrowHead(p1.x, p1.y, p2.x, p2.y, 13, c.c));
      g.appendChild(S('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, stroke: 'transparent', 'stroke-width': 14 / board.z, 'pointer-events': 'stroke' }));
      gConn.appendChild(g);
    });
  }

  function renderOverlay() {
    gOverlay.textContent = '';
    var k = 1 / board.z;
    var items = sel.map(byId).filter(Boolean);
    items.forEach(function (it) {
      var b = box(it), pad = 4 * k;
      gOverlay.appendChild(S('rect', { x: b.x - pad, y: b.y - pad, width: b.w + pad * 2, height: b.h + pad * 2, fill: 'none', stroke: '#3b82f6', 'stroke-width': 1.5 * k, 'stroke-dasharray': (5 * k) + ' ' + (4 * k), 'pointer-events': 'none' }));
    });
    if (items.length === 1 && !items[0].lk && items[0].t !== 'draw') {
      var it = items[0], hs = 6 * k;
      var handles = it.t === 'line' || it.t === 'arrow'
        ? [['p1', it.x, it.y], ['p2', it.x + it.w, it.y + it.h]]
        : [['nw', it.x, it.y], ['ne', it.x + it.w, it.y], ['se', it.x + it.w, it.y + it.h], ['sw', it.x, it.y + it.h]];
      handles.forEach(function (h) {
        gOverlay.appendChild(S('circle', { cx: h[1], cy: h[2], r: hs, fill: '#fff', stroke: '#3b82f6', 'stroke-width': 2 * k, 'data-handle': h[0], 'pointer-events': 'all', style: 'cursor:' + (h[0] === 'nw' || h[0] === 'se' ? 'nwse-resize' : h[0] === 'ne' || h[0] === 'sw' ? 'nesw-resize' : 'move') }));
      });
    }
  }

  function renderItem(it) {
    if (domHtml[it.id]) { domHtml[it.id].remove(); delete domHtml[it.id]; }
    if (domSvg[it.id]) { domSvg[it.id].remove(); delete domSvg[it.id]; }
    if (HTML_TYPES.indexOf(it.t) >= 0) {
      var d = htmlItem(it);
      d.style.zIndex = it.z;
      domHtml[it.id] = d;
      itemsEl.appendChild(d);
    } else {
      var g = it.t === 'draw' ? strokePath(it) : lineItem(it);
      domSvg[it.id] = g;
      gShapes.appendChild(g);
    }
  }

  function renderAll() {
    itemsEl.textContent = ''; gShapes.textContent = '';
    domHtml = {}; domSvg = {};
    board.items.slice().sort(function (a, b) { return a.z - b.z; }).forEach(renderItem);
    renderConns(); renderOverlay(); renderStyleBar(); applyView();
    hint.hidden = board.items.length > 0;
  }

  function applyView() {
    world.style.transform = 'translate(' + board.vx + 'px,' + board.vy + 'px) scale(' + board.z + ')';
    var s = 28 * board.z;
    vp.style.backgroundSize = s + 'px ' + s + 'px';
    vp.style.backgroundPosition = board.vx + 'px ' + board.vy + 'px';
    zoomLabel.textContent = Math.round(board.z * 100) + '%';
  }

  function zoomAt(cx, cy, factor) {
    var z = Math.min(4, Math.max(0.1, board.z * factor)), k = z / board.z;
    board.vx = cx - (cx - board.vx) * k; board.vy = cy - (cy - board.vy) * k; board.z = z;
    applyView(); renderOverlay(); renderConns();
  }

  function fit() {
    if (!board.items.length) { board.vx = vp.clientWidth / 2; board.vy = vp.clientHeight / 2; board.z = 1; applyView(); return; }
    var b = allBox(board.items), pad = 80;
    var z = Math.min(2, Math.max(0.1, Math.min((vp.clientWidth - pad) / Math.max(b.w, 1), (vp.clientHeight - pad) / Math.max(b.h, 1))));
    board.z = z; board.vx = vp.clientWidth / 2 - (b.x + b.w / 2) * z; board.vy = vp.clientHeight / 2 - (b.y + b.h / 2) * z;
    applyView(); renderOverlay(); renderConns();
  }

  /* ---------- التحديد ---------- */

  function select(ids, conn) {
    sel = ids; selConn = conn || null;
    Object.keys(domHtml).forEach(function (id) { domHtml[id].classList.toggle('sel', sel.indexOf(id) >= 0); });
    renderOverlay(); renderConns(); renderStyleBar();
  }

  function deleteSelected() {
    var before = snap();
    if (selConn) board.conns = board.conns.filter(function (c) { return c.id !== selConn; });
    var kill = sel.filter(function (id) { var i = byId(id); return i && !i.lk; });
    board.items = board.items.filter(function (i) { return kill.indexOf(i.id) < 0; });
    board.conns = board.conns.filter(function (c) { return kill.indexOf(c.a) < 0 && kill.indexOf(c.b) < 0; });
    sel = []; selConn = null;
    renderAll(); commit(before);
  }

  function cloneItems(ids, dx, dy) {
    var map = {}, out = [];
    ids.map(byId).filter(Boolean).forEach(function (it) {
      var n = JSON.parse(JSON.stringify(it));
      map[it.id] = n.id = C.uid(); n.z = maxZ() + 1 + out.length; n.lk = false;
      if (n.t === 'draw') n.p = n.p.map(function (q) { return [q[0] + dx, q[1] + dy].concat(q.slice(2)); });
      else { n.x += dx; n.y += dy; }
      out.push(n);
    });
    var conns = board.conns.filter(function (c) { return map[c.a] && map[c.b]; }).map(function (c) { return { id: C.uid(), a: map[c.a], b: map[c.b], c: c.c, ar: c.ar }; });
    return { items: out, conns: conns };
  }

  function duplicate() {
    if (!sel.length) return;
    var before = snap(), r = cloneItems(sel, 24, 24);
    board.items = board.items.concat(r.items); board.conns = board.conns.concat(r.conns);
    sel = r.items.map(function (i) { return i.id; });
    renderAll(); commit(before);
  }

  function copy() { if (sel.length) clip = JSON.stringify({ ids: sel, items: sel.map(byId).filter(Boolean), conns: board.conns }); }
  function paste() {
    if (!clip) return;
    var o = JSON.parse(clip), before = snap();
    var saved = { items: board.items, conns: board.conns };
    board.items = board.items.concat(o.items.filter(function (i) { return !byId(i.id); }));
    board.conns = o.conns;
    var r = cloneItems(o.ids, 24, 24);
    board.items = saved.items; board.conns = saved.conns;
    board.items = board.items.concat(r.items); board.conns = board.conns.concat(r.conns);
    sel = r.items.map(function (i) { return i.id; });
    renderAll(); commit(before);
  }

  function setZ(front) {
    var before = snap(), z = front ? maxZ() + 1 : Math.min.apply(0, board.items.map(function (i) { return i.z; })) - 1;
    sel.map(byId).filter(Boolean).forEach(function (i, k) { i.z = Math.max(0, front ? z + k : z); });
    renderAll(); commit(before);
  }

  /* ---------- إنشاء عناصر ---------- */

  function newItem(type, x, y, w, h) {
    var it = { id: C.uid(), t: type, x: x, y: y, w: w, h: h, c: type === 'sticky' ? style.sc : style.c, tc: '', f: type === 'sticky' ? true : style.f, z: maxZ() + 1, lk: false, sw: Math.max(1, Math.min(8, style.sw)) };
    if (type === 'text') { it.tx = ''; it.fs = 20; it.c = style.c; }
    else if (type === 'sticky' || SHAPE_TYPES.indexOf(type) >= 0) it.tx = '';
    return it;
  }

  function addItem(it) { board.items.push(it); renderItem(it); return it; }

  /* ---------- تحرير النص داخل العنصر ---------- */

  function startEdit(id, selectAll) {
    var it = byId(id), d = domHtml[id];
    if (!it || !d || it.lk || it.t === 'image') return;
    commitEdit();
    editing = id;
    var tx = d.querySelector('.bi-text'), before = snap();
    tx.contentEditable = 'plaintext-only';
    d.classList.add('editing');
    tx.focus();
    if (selectAll) { var r = document.createRange(); r.selectNodeContents(tx); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    tx.oninput = function () { it.tx = tx.textContent.slice(0, 2000); };
    tx.onkeydown = function (e) { e.stopPropagation(); if (e.key === 'Escape') { tx.blur(); } };
    tx.onblur = function () {
      tx.contentEditable = 'false'; d.classList.remove('editing');
      if (editing === id) editing = null;
      if (it.t === 'text') it.h = Math.max(28, Math.ceil(tx.scrollHeight));
      var cur = snap();
      if (cur !== before) { hist.push(before); redo = []; persist(); }
      if (domHtml[id]) renderItem(it);
      renderOverlay();
    };
  }
  function commitEdit() { if (editing && domHtml[editing]) { var tx = domHtml[editing].querySelector('.bi-text'); tx.blur(); } editing = null; }

  /* ---------- الإيماءات ---------- */

  function hitId(target) {
    var n = target.closest && target.closest('[data-id]');
    return n && vp.contains(n) ? n.getAttribute('data-id') : null;
  }

  function onDown(e) {
    if (e.target.closest('.bd-ui')) return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    try { vp.setPointerCapture(e.pointerId); } catch (err) { /* لا يدعم */ }
    var ids = Object.keys(pointers);
    if (ids.length === 2) {
      if (held) held.stop();
      var a = pointers[ids[0]], b = pointers[ids[1]];
      gesture = { kind: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      return;
    }
    if (ids.length > 2) return;
    if (editing && e.target.closest('[data-id="' + editing + '"]')) { delete pointers[e.pointerId]; return; }
    if (editing) commitEdit();
    var p = toWorld(e), r = vp.getBoundingClientRect();

    if (e.button === 1 || tool === 'hand' || space) { gesture = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: board.vx, vy: board.vy }; vp.classList.add('panning'); return; }

    if (tool === 'select') {
      var handle = e.target.closest && e.target.closest('[data-handle]');
      if (handle) { var it0 = byId(sel[0]); gesture = { kind: 'resize', h: handle.getAttribute('data-handle'), id: sel[0], orig: JSON.parse(JSON.stringify(it0)), before: snap() }; return; }
      var id = hitId(e.target), conn = e.target.closest && e.target.closest('[data-conn]');
      if (id) {
        var it = byId(id);
        if (e.shiftKey) { select(sel.indexOf(id) >= 0 ? sel.filter(function (x) { return x !== id; }) : sel.concat([id])); return; }
        if (sel.indexOf(id) < 0) select([id]);
        if (it.lk) return;
        var origs = {};
        sel.forEach(function (sid) { origs[sid] = JSON.parse(JSON.stringify(byId(sid))); });
        gesture = { kind: 'move', sx: p.x, sy: p.y, origs: origs, before: snap(), moved: false, dbl: e.detail > 1 ? id : null };
      } else if (conn) {
        select([], conn.getAttribute('data-conn'));
      } else {
        if (!e.shiftKey) select([]);
        gesture = { kind: 'marquee', sx: p.x, sy: p.y, cx: e.clientX - r.left, cy: e.clientY - r.top, base: e.shiftKey ? sel.slice() : [] };
      }
      return;
    }

    if (tool === 'pen') {
      var spec = PENS[style.pen];
      gesture = { kind: 'pen', before: snap(), it: { id: C.uid(), t: 'draw', tool: style.pen, c: penColor(), sw: Math.round(style.sw * spec.mult * 10) / 10, x: 0, y: 0, w: 0, h: 0, f: false, z: maxZ() + 1, lk: false, p: [[Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10]] }, last: p, lt: performance.now() };
      gesture.live = strokePath(gesture.it); gShapes.appendChild(gesture.live);
      if (held && style.pen !== 'highlighter') held.down(e);
      return;
    }
    if (tool === 'eraser') { gesture = { kind: 'erase', before: snap() }; erase(p); return; }
    if (tool === 'connect') { var from = hitId(e.target); if (from && byId(from) && byId(from).t !== 'draw') gesture = { kind: 'connect', from: from, line: S('line', { stroke: '#3b82f6', 'stroke-width': 2 / board.z, 'stroke-dasharray': '6 4', 'pointer-events': 'none' }), before: snap() }; if (gesture) gOverlay.appendChild(gesture.line); return; }
    if (tool === 'image') return;
    /* أدوات الإنشاء: ستكي، نص، أشكال، خط، سهم */
    gesture = { kind: 'create', type: tool, sx: p.x, sy: p.y, before: snap(), it: null };
  }

  function erase(p) {
    var r = 10 / board.z + style.sw, hit = board.items.filter(function (i) {
      if (i.t !== 'draw' || i.lk) return false;
      for (var k = 0; k < i.p.length; k++) if (Math.hypot(i.p[k][0] - p.x, i.p[k][1] - p.y) <= r + i.sw / 2) return true;
      return false;
    }).map(function (i) { return i.id; });
    if (!hit.length) return;
    board.items = board.items.filter(function (i) { return hit.indexOf(i.id) < 0; });
    hit.forEach(function (id) { if (domSvg[id]) { domSvg[id].remove(); delete domSvg[id]; } });
  }

  function onMove(e) {
    if (pointers[e.pointerId]) pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (!gesture) return;
    var g = gesture, p;
    if (g.kind === 'pinch') {
      var ids = Object.keys(pointers);
      if (ids.length < 2) return;
      var a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), r = vp.getBoundingClientRect();
      var cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      board.vx += cx - g.cx; board.vy += cy - g.cy;
      zoomAt(cx - r.left, cy - r.top, d / g.d);
      g.d = d; g.cx = cx; g.cy = cy;
      return;
    }
    if (g.kind === 'pan') { board.vx = g.vx + e.clientX - g.sx; board.vy = g.vy + e.clientY - g.sy; applyView(); return; }
    p = toWorld(e);
    if (g.kind === 'marquee') {
      var rect = vp.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
      marquee.hidden = false;
      marquee.style.left = Math.min(x, g.cx) + 'px'; marquee.style.top = Math.min(y, g.cy) + 'px';
      marquee.style.width = Math.abs(x - g.cx) + 'px'; marquee.style.height = Math.abs(y - g.cy) + 'px';
      var x1 = Math.min(p.x, g.sx), x2 = Math.max(p.x, g.sx), y1 = Math.min(p.y, g.sy), y2 = Math.max(p.y, g.sy);
      var hit = board.items.filter(function (i) { var q = box(i); return q.x < x2 && q.x + q.w > x1 && q.y < y2 && q.y + q.h > y1; }).map(function (i) { return i.id; });
      select(g.base.concat(hit.filter(function (id) { return g.base.indexOf(id) < 0; })));
    } else if (g.kind === 'move') {
      var dx = p.x - g.sx, dy = p.y - g.sy;
      if (!g.moved && Math.hypot(dx, dy) * board.z < 3) return;
      g.moved = true;
      Object.keys(g.origs).forEach(function (id) {
        var o = g.origs[id], it = byId(id);
        if (o.t === 'draw') it.p = o.p.map(function (q) { return [q[0] + dx, q[1] + dy].concat(q.slice(2)); });
        else { it.x = o.x + dx; it.y = o.y + dy; }
        renderItem(it);
      });
      renderConns(); renderOverlay();
    } else if (g.kind === 'resize') {
      resize(g, p, e.shiftKey);
    } else if (g.kind === 'pen') {
      if (held && style.pen !== 'highlighter') held.move(e);
      var last = g.last;
      if (Math.hypot(p.x - last.x, p.y - last.y) * board.z < 1.5) return;
      var pt = [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10];
      if (g.it.tool === 'brush') {
        var unit = style.sw * PENS.brush.mult, now = performance.now();
        var w = e.pointerType === 'pen' && e.pressure > 0 ? unit * (0.3 + 1.4 * e.pressure) : unit * Math.min(1.6, Math.max(0.45, 1.6 - Math.hypot(p.x - last.x, p.y - last.y) / Math.max(1, now - g.lt) * 0.9));
        g.w = g.w ? g.w * 0.6 + w * 0.4 : w; g.lt = now;
        pt.push(Math.round(g.w * 10) / 10);
      }
      g.it.p.push(pt); g.last = p;
      var fresh = strokePath(g.it); g.live.replaceWith(fresh); g.live = fresh;
    } else if (g.kind === 'erase') {
      erase(p);
    } else if (g.kind === 'connect') {
      var f = byId(g.from), bb = box(f), to = edge(bb, p), from = edge(bb, p);
      g.line.setAttribute('x1', from.x); g.line.setAttribute('y1', from.y); g.line.setAttribute('x2', p.x); g.line.setAttribute('y2', p.y);
      void to;
    } else if (g.kind === 'create') {
      var dx2 = p.x - g.sx, dy2 = p.y - g.sy;
      if (!g.it) {
        if (Math.hypot(dx2, dy2) * board.z < 6) return;
        g.it = addItem(newItem(g.type, g.sx, g.sy, 20, 20));
      }
      var it2 = g.it;
      if (it2.t === 'line' || it2.t === 'arrow') { it2.w = p.x - it2.x; it2.h = p.y - it2.y; if (e.shiftKey) { if (Math.abs(it2.w) > Math.abs(it2.h)) it2.h = 0; else it2.w = 0; } }
      else { it2.x = Math.min(g.sx, p.x); it2.y = Math.min(g.sy, p.y); it2.w = Math.max(20, Math.abs(dx2)); it2.h = Math.max(20, Math.abs(dy2)); }
      renderItem(it2);
    }
  }

  function resize(g, p, keep) {
    var it = byId(g.id), o = g.orig;
    if (!it) return;
    if (it.t === 'line' || it.t === 'arrow') {
      if (g.h === 'p1') { it.x = p.x; it.y = p.y; it.w = o.x + o.w - p.x; it.h = o.y + o.h - p.y; }
      else { it.w = p.x - o.x; it.h = p.y - o.y; }
    } else {
      var x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
      if (g.h.indexOf('n') >= 0) y1 = Math.min(p.y, y2 - 24); else y2 = Math.max(p.y, y1 + 24);
      if (g.h.indexOf('w') >= 0) x1 = Math.min(p.x, x2 - 24); else x2 = Math.max(p.x, x1 + 24);
      if (keep || it.t === 'image') {
        var ratio = o.w / o.h, nw = x2 - x1, nh = y2 - y1;
        if (nw / nh > ratio) nw = nh * ratio; else nh = nw / ratio;
        if (g.h.indexOf('w') >= 0) x1 = x2 - nw; else x2 = x1 + nw;
        if (g.h.indexOf('n') >= 0) y1 = y2 - nh; else y2 = y1 + nh;
      }
      it.x = x1; it.y = y1; it.w = x2 - x1; it.h = y2 - y1;
    }
    renderItem(it); renderConns(); renderOverlay();
  }

  function endPen(g) {
    g.live.remove();
    board.items.push(g.it); renderItem(g.it); commit(g.before);
    if (root.NoonerCorrect) root.NoonerCorrect.stamp(g.it);
  }

  /* ثبت القلم: ننهي الخط ونسلّم الرسم إلى LINA Correct. الشكل يصير شكلًا حقيقيًا يتحرك ويتغير حجمه. */
  function onHold() {
    var g = gesture;
    if (!g || g.kind !== 'pen') return;
    gesture = null;
    endPen(g);
    var mine = board;
    root.NoonerCorrect.run({
      last: g.it, unit: 1 / board.z, locked: !!page.lock,
      strokes: function () { return mine.items.filter(function (i) { return i.t === 'draw' && !i.lk; }).map(function (i) { return { id: i.id, t: i.tool, p: i.p, w: i.sw, c: i.c }; }); },
      screen: function (b) { var r = vp.getBoundingClientRect(); return { x: r.left + board.vx + b.x * board.z, y: r.top + board.vy + b.y * board.z, w: b.w * board.z, h: b.h * board.z }; },
      replace: function (keys, out) {
        if (board !== mine || section.hidden || !keys.every(byId)) return null;
        var before = snap(), z = maxZ() + 1, s = out.shape, fresh, old = board.items.filter(function (i) { return keys.indexOf(i.id) >= 0; });
        var base = function (o) { return Object.assign({ id: C.uid(), x: 0, y: 0, w: 0, h: 0, c: out.c, tc: '', f: false, z: z, lk: false }, o); };
        if (s && s.up) {
          var sw = Math.max(1, Math.min(20, out.lines[0].w));
          if (s.a) fresh = [base({ t: s.type, x: s.a[0], y: s.a[1], w: s.b[0] - s.a[0], h: s.b[1] - s.a[1], sw: sw })];
          else fresh = [base({ t: s.type, x: s.x, y: s.y, w: Math.max(20, s.w), h: Math.max(20, s.h), sw: sw, tx: '' })];
        } else fresh = out.lines.map(function (l) { return base({ t: 'draw', tool: out.t, sw: l.w, p: l.p }); });
        board.items = board.items.filter(function (i) { return keys.indexOf(i.id) < 0; }).concat(fresh);
        renderAll(); commit(before);
        return function () {
          if (board !== mine || section.hidden) return;
          var now = snap(), ids = fresh.map(function (i) { return i.id; });
          board.items = board.items.filter(function (i) { return ids.indexOf(i.id) < 0; }).concat(old);
          board.conns = board.conns.filter(function (c) { return ids.indexOf(c.a) < 0 && ids.indexOf(c.b) < 0; });
          sel = sel.filter(byId);
          renderAll(); commit(now);
        };
      }
    });
  }

  function onUp(e) {
    delete pointers[e.pointerId];
    if (held) held.stop();
    var g = gesture;
    if (g && g.kind === 'pinch') { if (Object.keys(pointers).length < 2) gesture = null; return; }
    if (!g) return;
    gesture = null;
    vp.classList.remove('panning');
    if (g.kind === 'marquee') marquee.hidden = true;
    else if (g.kind === 'move') {
      if (g.moved) commit(g.before);
      else if (g.dbl && !e.shiftKey) startEdit(g.dbl, false);
    } else if (g.kind === 'resize' || g.kind === 'erase') {
      renderAll(); commit(g.before);
    } else if (g.kind === 'pen') {
      endPen(g);
    } else if (g.kind === 'connect') {
      g.line.remove();
      var to = hitId(document.elementFromPoint(e.clientX, e.clientY) || document.body);
      if (to && to !== g.from && byId(to) && byId(to).t !== 'draw' && !board.conns.some(function (c) { return (c.a === g.from && c.b === to) || (c.a === to && c.b === g.from); })) {
        board.conns.push({ id: C.uid(), a: g.from, b: to, c: style.c === '#1d1d1d' || style.c === '#f0efed' ? '#8e8b86' : style.c, ar: true });
        renderConns(); commit(g.before);
      }
    } else if (g.kind === 'create') {
      var it = g.it;
      if (!it) {
        var type = g.type, w = type === 'sticky' ? 180 : type === 'text' ? 220 : type === 'line' || type === 'arrow' ? 140 : 150, h = type === 'sticky' ? 180 : type === 'text' ? 32 : type === 'line' || type === 'arrow' ? 0 : 100;
        it = addItem(newItem(type, g.sx - (type === 'line' || type === 'arrow' ? 0 : w / 2), g.sy - (type === 'line' || type === 'arrow' ? 0 : h / 2), w, h));
      }
      select([it.id]);
      commit(g.before);
      setTool('select');
      if (HTML_TYPES.indexOf(it.t) >= 0 && it.t !== 'image') startEdit(it.id, true);
    }
  }

  function addImage() {
    B.pickImage(function (src) {
      var img = new Image();
      img.onload = function () {
        var before = snap(), w = Math.min(360, img.naturalWidth), h = w * img.naturalHeight / img.naturalWidth;
        var c = { x: (vp.clientWidth / 2 - board.vx) / board.z, y: (vp.clientHeight / 2 - board.vy) / board.z };
        var it = addItem(newItem('image', c.x - w / 2, c.y - h / 2, w, h));
        it.src = src; renderItem(it); select([it.id]); commit(before); setTool('select');
      };
      img.src = src;
    }, api());
  }

  /* ---------- شريط الأدوات والأنماط ---------- */

  function setTool(name) {
    tool = name;
    commitEdit();
    vp.setAttribute('data-tool', name);
    [].forEach.call(toolbar.querySelectorAll('[data-tool]'), function (b) { b.classList.toggle('on', b.getAttribute('data-tool') === name); });
    if (name !== 'select') select([]);
    renderStyleBar();
    if (name === 'image') { addImage(); }
    if (name === 'pen' && root.NoonerCorrect) root.NoonerCorrect.hint();
  }

  function applyStyle(fn) {
    var items = sel.map(byId).filter(function (i) { return i && !i.lk; });
    if (!items.length) return;
    var before = snap();
    items.forEach(fn);
    renderAll(); commit(before);
  }

  function renderStyleBar() {
    if (!styleBar) return;
    var items = sel.map(byId).filter(Boolean);
    var creating = ['sticky', 'text', 'rect', 'ellipse', 'triangle', 'diamond', 'star', 'arrow', 'line', 'pen', 'connect'].indexOf(tool) >= 0;
    styleBar.hidden = !(items.length || selConn || creating);
    styleBar.textContent = '';
    if (styleBar.hidden) return;
    var onlySticky = items.length ? items.every(function (i) { return i.t === 'sticky'; }) : tool === 'sticky';
    var isPen = tool === 'pen';

    if (isPen) {
      var pens = el('div', { class: 'bd-group' });
      [['pen', 'w_toolPen'], ['pencil', 'w_toolPencil'], ['marker', 'w_toolMarker'], ['highlighter', 'w_toolHighlighter'], ['brush', 'w_toolBrush']].forEach(function (x) {
        pens.appendChild(el('button', { class: 'bd-b' + (style.pen === x[0] ? ' on' : ''), title: t(x[1]), onclick: function () { style.pen = x[0]; renderStyleBar(); } }, [el('span', { text: t(x[1]) })]));
      });
      styleBar.appendChild(pens);
    }

    var sw = el('div', { class: 'bd-group' });
    PALETTE.forEach(function (c) {
      var cur = isPen ? penColor() : onlySticky ? style.sc : (items[0] && items[0].t === 'text' ? items[0].c : style.c);
      sw.appendChild(el('button', { class: 'bd-sw' + (cur === c ? ' on' : ''), style: 'background:' + (onlySticky ? pastel(c) : c), 'aria-label': c, onclick: function () {
        if (isPen) style.pc = c; else if (onlySticky) style.sc = c; else style.c = c;
        applyStyle(function (i) { if (i.t === 'text') { i.tc = c; i.c = c; } else i.c = c; });
        if (selConn) { var cn = board.conns.filter(function (x) { return x.id === selConn; })[0]; if (cn) { cn.c = c; renderConns(); persist(); } }
        renderStyleBar();
      } }));
    });
    var custom = el('input', { type: 'color', class: 'bd-custom', value: isPen ? penColor() : style.c, 'aria-label': t('w_color') });
    custom.addEventListener('input', function () { var c = custom.value; if (isPen) style.pc = c; else if (onlySticky) style.sc = c; else style.c = c; applyStyle(function (i) { i.c = c; if (i.t === 'text') i.tc = c; }); });
    sw.appendChild(custom);
    styleBar.appendChild(sw);

    if (!onlySticky && tool !== 'connect') {
      var size = el('input', { type: 'range', min: '1', max: isPen ? '24' : '12', value: String(Math.min(style.sw, isPen ? 24 : 12)), 'aria-label': t('w_size') });
      size.addEventListener('input', function () { style.sw = Number(size.value); applyStyle(function (i) { if (i.t === 'draw') { i.sw = Math.round(style.sw * (PENS[i.tool] || PENS.pen).mult * 10) / 10; } else if (i.t === 'text') i.fs = 12 + style.sw * 4; else i.sw = style.sw; }); });
      styleBar.appendChild(el('div', { class: 'bd-group' }, [size]));
    }
    var shapesSel = items.some(function (i) { return SHAPE_TYPES.indexOf(i.t) >= 0; }) || SHAPE_TYPES.indexOf(tool) >= 0;
    if (shapesSel) styleBar.appendChild(el('div', { class: 'bd-group' }, [el('button', { class: 'bd-b' + (style.f ? ' on' : ''), onclick: function () { style.f = !style.f; applyStyle(function (i) { i.f = style.f; }); renderStyleBar(); } }, [el('span', { text: t('w_fill') })])]));
    if (items.length) {
      var acts = el('div', { class: 'bd-group' });
      [['copy', 'duplicate', duplicate], ['layers', 'w_front', function () { setZ(true); }], ['minus', 'w_back', function () { setZ(false); }], ['lock', items[0].lk ? 'w_unlock' : 'w_lock', function () { var b = snap(); items.forEach(function (i) { i.lk = !i.lk; }); renderAll(); commit(b); }], ['trash-2', 'delete', deleteSelected]].forEach(function (a) {
        acts.appendChild(el('button', { class: 'bd-b icon', title: t(a[1]), 'aria-label': t(a[1]), icon: a[0], onclick: a[2] }));
      });
      styleBar.appendChild(acts);
    } else if (selConn) {
      styleBar.appendChild(el('div', { class: 'bd-group' }, [el('button', { class: 'bd-b icon', title: t('delete'), 'aria-label': t('delete'), icon: 'trash-2', onclick: deleteSelected })]));
    }
  }

  /* ---------- تصدير وتحويل ---------- */

  function wrapText(ctx, text, maxW) {
    var lines = [];
    String(text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/), line = '';
      words.forEach(function (w) {
        var test = line ? line + ' ' + w : w;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
      });
      lines.push(line);
    });
    return lines;
  }

  function exportPng() {
    if (!board.items.length) return;
    var b = allBox(board.items), pad = 40, scale = 2;
    var cw = Math.min(8000, Math.ceil((b.w + pad * 2) * scale)), ch = Math.min(8000, Math.ceil((b.h + pad * 2) * scale));
    var canvas = document.createElement('canvas'); canvas.width = cw; canvas.height = ch;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = theme() === 'light' ? '#ffffff' : '#191919'; ctx.fillRect(0, 0, cw, ch);
    ctx.scale(scale, scale); ctx.translate(pad - b.x, pad - b.y);
    var jobs = [];
    board.items.slice().sort(function (a, c) { return a.z - c.z; }).forEach(function (it) {
      jobs.push(new Promise(function (done) {
        ctx.save();
        if (it.t === 'image') { var im = new Image(); im.onload = function () { ctx.drawImage(im, it.x, it.y, it.w, it.h); done(); }; im.onerror = done; im.src = it.src; ctx.restore(); return; }
        paintItem(ctx, it); ctx.restore(); done();
      }));
    });
    Promise.all(jobs).then(function () {
      var conns = board.conns;
      ctx.save();
      conns.forEach(function (c) {
        var a = byId(c.a), d = byId(c.b); if (!a || !d) return;
        var ba = box(a), bb = box(d), p1 = edge(ba, { x: bb.x + bb.w / 2, y: bb.y + bb.h / 2 }), p2 = edge(bb, { x: ba.x + ba.w / 2, y: ba.y + ba.h / 2 });
        ctx.strokeStyle = c.c; ctx.fillStyle = c.c; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
        if (c.ar) head(ctx, p1.x, p1.y, p2.x, p2.y, 13);
      });
      ctx.restore();
      canvas.toBlob(function (blob) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
        a.download = ((page.title || t('w_board')).replace(/[\\/:*?"<>|]/g, '-')) + '.png'; a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      });
    });
  }

  function head(ctx, x1, y1, x2, y2, s) {
    var a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)); ctx.lineTo(x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
  }

  function paintItem(ctx, it) {
    var ink = textColor();
    if (it.t === 'draw') {
      var spec = PENS[it.tool] || PENS.pen;
      ctx.globalAlpha = spec.alpha; ctx.strokeStyle = it.c; ctx.fillStyle = it.c; ctx.lineCap = spec.cap; ctx.lineJoin = 'round';
      if (it.p.length === 1) { ctx.beginPath(); ctx.arc(it.p[0][0], it.p[0][1], (it.p[0][2] || it.sw) / 2, 0, 7); ctx.fill(); return; }
      for (var i = 1; i < it.p.length; i++) { ctx.lineWidth = it.tool === 'brush' ? ((it.p[i - 1][2] || it.sw) + (it.p[i][2] || it.sw)) / 2 : it.sw; ctx.beginPath(); ctx.moveTo(it.p[i - 1][0], it.p[i - 1][1]); ctx.lineTo(it.p[i][0], it.p[i][1]); ctx.stroke(); }
      return;
    }
    if (it.t === 'line' || it.t === 'arrow') {
      ctx.strokeStyle = it.c; ctx.fillStyle = it.c; ctx.lineWidth = it.sw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(it.x, it.y); ctx.lineTo(it.x + it.w, it.y + it.h); ctx.stroke();
      if (it.t === 'arrow') head(ctx, it.x, it.y, it.x + it.w, it.y + it.h, 8 + it.sw * 2);
      return;
    }
    var x = it.x, y = it.y, w = it.w, h = it.h;
    if (it.t === 'sticky') { ctx.fillStyle = pastel(it.c); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 8; ctx.fillRect(x, y, w, h); ctx.shadowBlur = 0; }
    else if (SHAPE_TYPES.indexOf(it.t) >= 0) {
      ctx.lineWidth = it.sw; ctx.strokeStyle = it.c; ctx.fillStyle = it.c + '40'; ctx.lineJoin = 'round'; ctx.beginPath();
      if (it.t === 'rect') { var r = 10; ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); }
      else if (it.t === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 7);
      else if (it.t === 'triangle') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); }
      else if (it.t === 'diamond') { ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w, y + h / 2); ctx.lineTo(x + w / 2, y + h); ctx.lineTo(x, y + h / 2); }
      else for (var k = 0; k < 10; k++) { var rr = k % 2 ? 0.42 : 1, an = -Math.PI / 2 + k * Math.PI / 5, px = x + w / 2 + Math.cos(an) * w / 2 * rr, py = y + h / 2 + Math.sin(an) * h / 2 * rr; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
      ctx.closePath(); if (it.f) ctx.fill(); ctx.stroke();
    }
    if (it.tx) {
      var fs = it.t === 'text' ? it.fs || 20 : 16;
      ctx.font = fs + 'px system-ui, sans-serif'; ctx.fillStyle = it.t === 'sticky' ? '#1d1d1d' : it.t === 'text' ? it.tc || ink : ink; ctx.textBaseline = 'top';
      var lines = wrapText(ctx, it.tx, w - 20), total = lines.length * fs * 1.4, ty = it.t === 'sticky' || it.t === 'text' ? y + 10 : y + (h - total) / 2;
      ctx.textAlign = it.t === 'sticky' || it.t === 'text' ? 'left' : 'center';
      lines.forEach(function (ln, n) { ctx.fillText(ln, it.t === 'sticky' || it.t === 'text' ? x + 10 : x + w / 2, ty + n * fs * 1.4); });
    }
  }

  function toTasks() {
    var notes = board.items.filter(function (i) { return i.t === 'sticky' && (i.tx || '').trim(); }).sort(function (a, b) { return a.y - b.y || a.x - b.x; });
    if (!notes.length) { root.Nooner.toast(t('w_noSticky')); return; }
    var block = C.newBlock('database', { data: B.defaults('database') });
    var d = block.data, status = d.cols[1], nameCol = d.cols[0];
    notes.forEach(function (n) {
      var cells = {}; cells[nameCol.id] = n.tx.trim().split('\n')[0].slice(0, 120); cells[status.id] = status.o[0];
      d.rows.push({ id: C.uid(), c: cells });
    });
    root.Nooner.addPage({ title: (page.title || t('w_board')) + ' · ' + t('k_database'), icon: 'circle-check', blocks: [block] });
    root.Nooner.toast(t('w_tasksCreated', { n: notes.length }));
  }

  /* ---------- البناء والعرض ---------- */

  function tbtn(def) {
    var b = el('button', { class: 'bd-b icon', 'data-tool': def[0], title: t(def[2]) + (def[3] ? ' (' + def[3].toUpperCase() + ')' : ''), 'aria-label': t(def[2]), icon: def[1], size: 18, onclick: function () { setTool(def[0]); } });
    return b;
  }

  function build() {
    built = true;
    titleInput = el('input', { class: 'bd-title', type: 'text', dir: 'auto', 'aria-label': t('w_board'), placeholder: t('w_board') });
    titleInput.addEventListener('input', function () { root.Nooner.setTitle(titleInput.value.slice(0, 300)); });
    toolbar = el('div', { class: 'bd-tools bd-ui', role: 'toolbar' });
    TOOLS.forEach(function (d) { toolbar.appendChild(d ? tbtn(d) : el('span', { class: 'bd-sep' })); });
    toolbar.appendChild(el('span', { class: 'bd-sep' }));
    toolbar.appendChild(el('button', { class: 'bd-b icon', title: t('w_toTasks'), 'aria-label': t('w_toTasks'), icon: 'circle-check', size: 18, onclick: toTasks }));
    toolbar.appendChild(el('button', { class: 'bd-b icon', title: t('w_exportPng'), 'aria-label': t('w_exportPng'), icon: 'download', size: 18, onclick: exportPng }));
    section.appendChild(el('div', { class: 'bd-top' }, [titleInput, toolbar]));

    vp = el('div', { class: 'bd-view', 'data-tool': 'select', tabindex: '0' });
    itemsEl = el('div', { class: 'bd-items' });
    svg = S('svg', { class: 'bd-svg', width: '1', height: '1' });
    gConn = S('g'); gShapes = S('g'); gOverlay = S('g');
    [gShapes, gConn, gOverlay].forEach(function (g) { svg.appendChild(g); });
    world = el('div', { class: 'bd-world' }, [itemsEl, svg]);
    marquee = el('div', { class: 'bd-marquee' }); marquee.hidden = true;
    hint = el('p', { class: 'bd-hint muted', text: t('w_empty') });
    vp.appendChild(world); vp.appendChild(marquee); vp.appendChild(hint);
    section.appendChild(vp);

    styleBar = el('div', { class: 'bd-style bd-ui' }); styleBar.hidden = true;
    zoomLabel = el('span', { class: 'bd-zoom-n' });
    var zoom = el('div', { class: 'bd-zoom bd-ui' }, [
      el('button', { class: 'bd-b icon', title: t('w_zoomOut'), 'aria-label': t('w_zoomOut'), icon: 'zoom-out', size: 18, onclick: function () { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, 1 / 1.25); } }),
      zoomLabel,
      el('button', { class: 'bd-b icon', title: t('w_zoomIn'), 'aria-label': t('w_zoomIn'), icon: 'zoom-in', size: 18, onclick: function () { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, 1.25); } }),
      el('button', { class: 'bd-b', title: t('w_fit'), onclick: fit }, [el('span', { text: t('w_fit') })])
    ]);
    section.appendChild(styleBar); section.appendChild(zoom);

    root.NoonerLaser.attach(vp, function () { return tool === 'laser' && !space; });
    if (root.NoonerCorrect) held = root.NoonerCorrect.holder(onHold);
    vp.addEventListener('contextmenu', function (e) { if (tool === 'pen') e.preventDefault(); });
    vp.addEventListener('pointerdown', onDown);
    vp.addEventListener('pointermove', onMove);
    vp.addEventListener('pointerup', onUp);
    vp.addEventListener('pointercancel', onUp);
    vp.addEventListener('dblclick', function (e) {
      if (tool !== 'select') return;
      var hit = hitId(e.target);
      if (hit) { select([hit]); startEdit(hit, false); return; }
      if (e.target.closest('[data-conn]') || e.target.closest('[data-handle]')) return;
      var p = toWorld(e), before = snap(), it = addItem(newItem('sticky', p.x - 90, p.y - 90, 180, 180));
      select([it.id]); commit(before); startEdit(it.id, true);
    });
    vp.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = vp.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.01));
      else { board.vx -= e.deltaX; board.vy -= e.deltaY; applyView(); }
    }, { passive: false });
    vp.addEventListener('dragover', function (e) { e.preventDefault(); });
    vp.addEventListener('drop', function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault();
      B.compressImage(f, 1000, 400000).then(function (src) {
        var img = new Image();
        img.onload = function () {
          var p = toWorld(e), before = snap(), w = Math.min(360, img.naturalWidth), it = addItem(newItem('image', p.x - w / 2, p.y - 40, w, w * img.naturalHeight / img.naturalWidth));
          it.src = src; renderItem(it); select([it.id]); commit(before);
        };
        img.src = src;
      }, function () { root.Nooner.toast(t('w_imageBad')); });
    });

    document.addEventListener('keyup', function (e) { if (e.code === 'Space') space = false; });
    document.addEventListener('keydown', onKey);
  }

  function typing(e) { var n = e.target; return n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)); }

  function onKey(e) {
    if (section.hidden || typing(e) || document.querySelector('.wk-modal') || document.getElementById('dialog').open) return;
    var mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.code === 'Space') { space = true; e.preventDefault(); return; }
    if (mod && k === 'z') { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
    if (mod && k === 'y') { e.preventDefault(); doRedo(); return; }
    if (mod && k === 'a') { e.preventDefault(); select(board.items.map(function (i) { return i.id; })); return; }
    if (mod && k === 'c') { copy(); return; }
    if (mod && k === 'v') { e.preventDefault(); paste(); return; }
    if (mod && k === 'd') { e.preventDefault(); duplicate(); return; }
    if (mod) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
    if (e.key === 'Escape') { select([]); setTool('select'); return; }
    if (e.key === 'Enter' && sel.length === 1) { e.preventDefault(); startEdit(sel[0], false); return; }
    if (e.key.indexOf('Arrow') === 0 && sel.length) {
      e.preventDefault();
      var step = e.shiftKey ? 20 : 4, dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0, before = snap();
      sel.map(byId).filter(function (i) { return i && !i.lk; }).forEach(function (i) { if (i.t === 'draw') i.p = i.p.map(function (q) { return [q[0] + dx, q[1] + dy].concat(q.slice(2)); }); else { i.x += dx; i.y += dy; } });
      renderAll(); commit(before); return;
    }
    if (k === '+' || k === '=') { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, 1.25); return; }
    if (k === '-') { zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, 0.8); return; }
    if (k === '0') { fit(); return; }
    var def = TOOLS.filter(function (d) { return d && d[3] === k; })[0];
    if (def) setTool(def[0]);
  }

  function doUndo() { if (!hist.length) return; redo.push(snap()); restore(hist.pop()); }
  function doRedo() { if (!redo.length) return; hist.push(snap()); restore(redo.pop()); }

  function show(p) {
    if (!built) build();
    commitEdit();
    if (page !== p) { hist = []; redo = []; sel = []; selConn = null; tool = 'select'; }
    page = p;
    board = p.board;
    section.hidden = false;
    document.body.classList.add('board-on');
    titleInput.value = p.title;
    setTool('select');
    renderAll();
    if (!board.items.length || (board.vx === 0 && board.vy === 0 && board.z === 1)) { board.vx = vp.clientWidth / 2 - (board.items.length ? 0 : 0); board.vy = vp.clientHeight / 2; applyView(); if (board.items.length) fit(); }
  }

  function hide() {
    if (!built) return;
    commitEdit();
    section.hidden = true;
    if (root.NoonerCorrect) root.NoonerCorrect.close();
    document.body.classList.remove('board-on');
  }

  root.NoonerBoard = { show: show, hide: hide, exportPng: function () { if (board) exportPng(); } };
})(window);
