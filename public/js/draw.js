/* الرسم الحر على الصفحة مباشرة.
   طبقتا canvas فوق الصفحة: واحدة للخطوط المحفوظة وواحدة للخط الجاري رسمه. الخطوط تُحفظ داخل الصفحة (page.ink)
   فتتزامن وتُصدَّر معها. الإحداثيات نسبة لزاوية عمود الصفحة، فتبقى محاذية للنص عند تغيير عرض النافذة. */
(function (root) {
  var KEY = 'nooner.draw.v1';
  var PAGE = document.getElementById('page');
  var COLUMN = PAGE && PAGE.querySelector('.column');
  if (!PAGE || !COLUMN) return;

  /* mult: مضاعف السماكة، alpha: الشفافية، cap: شكل الرأس */
  var TOOLS = {
    pen: { mult: 1, alpha: 1, cap: 'round' },
    pencil: { mult: 0.7, alpha: 0.7, cap: 'round' },
    marker: { mult: 2.6, alpha: 0.88, cap: 'round' },
    highlighter: { mult: 6, alpha: 0.32, cap: 'butt' },
    brush: { mult: 1.6, alpha: 1, cap: 'round' }
  };
  var ORDER = ['pen', 'pencil', 'marker', 'highlighter', 'brush', 'laser', 'eraser', 'move'];
  var PALETTE = ['#f0efed', '#1d1d1d', '#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#8b5cf6', '#ec4899', '#a8a29e', '#7c4a2d'];
  var MAX_HISTORY = 40;

  var T = {
    ar: { draw: 'رسم حر', pen: 'قلم حبر', pencil: 'قلم رصاص', marker: 'ماركر', highlighter: 'هايلايتر', brush: 'فرشاة', laser: 'قلم مؤقت (يختفي بعد الرسم)',
      eraser: 'ممحاة', move: 'تحريك الصفحة', undo: 'تراجع', clear: 'مسح كل الرسم', done: 'تم', size: 'السماكة', color: 'لون مخصص',
      clearConfirm: 'تمسح كل الرسم في هذي الصفحة؟' },
    en: { draw: 'Draw', pen: 'Pen', pencil: 'Pencil', marker: 'Marker', highlighter: 'Highlighter', brush: 'Brush', laser: 'Disappearing pen',
      eraser: 'Eraser', move: 'Move page', undo: 'Undo', clear: 'Clear all drawing', done: 'Done', size: 'Size', color: 'Custom color',
      clearConfirm: 'Clear all drawing on this page?' }
  };
  function t(k) { return (T[(document.documentElement.lang || 'en').slice(0, 2)] || T.en)[k]; }

  function loadSettings() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* افتراضي */ }
    return {
      tool: ORDER.indexOf(s.tool) >= 0 ? s.tool : 'pen',
      color: typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : null,
      size: Math.min(24, Math.max(1, Number(s.size) || 3))
    };
  }
  var settings = loadSettings();
  function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ممتلئ */ } }
  function color() {
    if (settings.color) return settings.color;
    return document.documentElement.getAttribute('data-theme') === 'light' ? '#1d1d1d' : '#f0efed';
  }

  var active = false;
  var base, live, bctx, lctx, dpr = 1;
  var bar, drawBtn, sizeInput, sizeVal, colorInput;
  var history = [], historyPage = null;
  var held = null; /* مؤقّت تثبيت القلم من correct.js */
  var stroke = null, erasing = false, erased = false, last = null, lastTime = 0, lastW = 0;

  function page() { return root.Nooner.current(); }

  /* ---------- الهندسة ---------- */

  function geom() {
    var pr = PAGE.getBoundingClientRect(), cr = COLUMN.getBoundingClientRect();
    return { ox: cr.left - pr.left + PAGE.scrollLeft, oy: cr.top - pr.top + PAGE.scrollTop, cl: cr.left, ct: cr.top };
  }

  function resize() {
    var w = PAGE.clientWidth;
    var h = Math.max(COLUMN.offsetHeight + COLUMN.offsetTop, PAGE.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    while (h * dpr > 16000 && dpr > 1) dpr = 1;
    [base, live].forEach(function (c) {
      c.style.width = w + 'px';
      c.style.height = h + 'px';
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    });
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  /* ---------- الرسم ---------- */

  function drawStroke(ctx, s, ox, oy) {
    var spec = TOOLS[s.t] || TOOLS.pen, p = s.p;
    ctx.save();
    ctx.globalAlpha = spec.alpha;
    ctx.strokeStyle = s.c;
    ctx.fillStyle = s.c;
    ctx.lineCap = spec.cap;
    ctx.lineJoin = 'round';
    if (p.length === 1) {
      ctx.beginPath();
      ctx.arc(ox + p[0][0], oy + p[0][1], (p[0][2] || s.w) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.t === 'brush') {
      for (var i = 1; i < p.length; i++) {
        ctx.lineWidth = ((p[i - 1][2] || s.w) + (p[i][2] || s.w)) / 2;
        ctx.beginPath();
        ctx.moveTo(ox + p[i - 1][0], oy + p[i - 1][1]);
        ctx.lineTo(ox + p[i][0], oy + p[i][1]);
        ctx.stroke();
      }
    } else {
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(ox + p[0][0], oy + p[0][1]);
      for (var j = 1; j < p.length - 1; j++) {
        ctx.quadraticCurveTo(ox + p[j][0], oy + p[j][1], ox + (p[j][0] + p[j + 1][0]) / 2, oy + (p[j][1] + p[j + 1][1]) / 2);
      }
      ctx.lineTo(ox + p[p.length - 1][0], oy + p[p.length - 1][1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function redraw() {
    var g = geom();
    bctx.clearRect(0, 0, base.width, base.height);
    var pg = page();
    ((pg && pg.ink) || []).forEach(function (s) { drawStroke(bctx, s, g.ox, g.oy); });
  }

  function redrawLive() {
    var g = geom();
    lctx.clearRect(0, 0, live.width, live.height);
    if (stroke) drawStroke(lctx, stroke, g.ox, g.oy);
  }

  /* ---------- السجل والحفظ ---------- */

  function pushHistory() {
    var pg = page();
    history.push((pg.ink || []).slice());
    if (history.length > MAX_HISTORY) history.shift();
  }

  function setInk(arr) {
    var pg = page();
    if (arr.length) pg.ink = arr; else delete pg.ink;
    root.Nooner.touch();
    redraw();
  }

  function undo() {
    if (!history.length) return;
    setInk(history.pop());
  }

  /* ---------- المؤشر ---------- */

  function local(e) {
    var g = geom();
    return [Math.round((e.clientX - g.cl) * 10) / 10, Math.round((e.clientY - g.ct) * 10) / 10];
  }

  function distToSeg(px, py, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    var u = len ? Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / len)) : 0;
    var x = a[0] + u * dx - px, y = a[1] + u * dy - py;
    return Math.sqrt(x * x + y * y);
  }

  function eraseAt(pt) {
    var pg = page(), ink = pg.ink || [];
    var r = settings.size * 1.5 + 6;
    var keep = ink.filter(function (s) {
      var p = s.p;
      if (p.length === 1) return Math.hypot(p[0][0] - pt[0], p[0][1] - pt[1]) > r;
      for (var i = 1; i < p.length; i++) if (distToSeg(pt[0], pt[1], p[i - 1], p[i]) <= r) return false;
      return true;
    });
    if (keep.length === ink.length) return;
    if (!erased) { pushHistory(); erased = true; }
    setInk(keep);
  }

  function addPoint(e) {
    var pt = local(e), now = performance.now();
    if (last && Math.hypot(pt[0] - last[0], pt[1] - last[1]) < 1.5) return;
    if (settings.tool === 'brush') {
      var unit = settings.size * TOOLS.brush.mult, w;
      if (e.pointerType === 'pen' && e.pressure > 0) {
        w = unit * (0.3 + 1.4 * e.pressure);
      } else {
        var speed = last ? Math.hypot(pt[0] - last[0], pt[1] - last[1]) / Math.max(1, now - lastTime) : 0;
        w = unit * Math.min(1.6, Math.max(0.45, 1.6 - speed * 0.9));
      }
      w = lastW ? lastW * 0.6 + w * 0.4 : w;
      lastW = w;
      pt.push(Math.round(w * 10) / 10);
    }
    stroke.p.push(pt);
    last = pt;
    lastTime = now;
  }

  function onDown(e) {
    if (!active || settings.tool === 'move' || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    try { live.setPointerCapture(e.pointerId); } catch (err) { /* بعض مصادر المؤشر لا تدعم الالتقاط */ }
    if (historyPage !== page().id) { history = []; historyPage = page().id; }
    last = null;
    lastW = 0;
    if (settings.tool === 'eraser') {
      erasing = true;
      erased = false;
      eraseAt(local(e));
      return;
    }
    var spec = TOOLS[settings.tool];
    stroke = { t: settings.tool, c: color(), w: Math.round(settings.size * spec.mult * 10) / 10, p: [] };
    addPoint(e);
    redrawLive();
    if (held && settings.tool !== 'highlighter') held.down(e);
  }

  /* الأحداث المدمجة تعطي نقاطًا أدق، وإن كانت فارغة نستعمل الحدث نفسه. */
  function samples(e) {
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    return list.length ? list : [e];
  }

  function onMove(e) {
    if (erasing) {
      samples(e).forEach(function (ev) { eraseAt(local(ev)); });
      return;
    }
    if (!stroke) return;
    if (held && settings.tool !== 'highlighter') held.move(e);
    samples(e).forEach(addPoint);
    redrawLive();
  }

  function onUp() {
    if (held) held.stop();
    if (erasing) { erasing = false; return; }
    if (!stroke) return;
    var s = stroke;
    stroke = null;
    lctx.clearRect(0, 0, live.width, live.height);
    if (!s.p.length) return;
    pushHistory();
    var pg = page();
    pg.ink = (pg.ink || []).concat([s]);
    root.Nooner.touch();
    if (root.NoonerCorrect) root.NoonerCorrect.stamp(s);
    var g = geom();
    drawStroke(bctx, s, g.ox, g.oy);
  }

  /* ثبت القلم في مكانه: ننهي الخط ونسلّم ما رُسم إلى LINA Correct. */
  function onHold() {
    if (!stroke) return;
    var C = root.NoonerCorrect, s = stroke, pg = page(), id = pg.id;
    onUp();
    C.run({
      last: s, unit: 1, locked: !!pg.lock,
      strokes: function () { return pg.ink || []; },
      screen: function (b) { var g = geom(); return { x: b.x + g.cl, y: b.y + g.ct, w: b.w, h: b.h }; },
      /* يرجع دالة التراجع، أو null إذا تغيّر الرسم أثناء القراءة. */
      replace: function (keys, out) {
        var now = page();
        if (!now || now.id !== id || now.board) return null;
        var ink = now.ink || [], at = -1, keep = ink.filter(function (x, i) { var mine = keys.indexOf(C.keyOf(x)) >= 0; if (mine) at = i; return !mine; });
        if (ink.length - keep.length !== keys.length) return null;
        var fresh = out.lines.map(function (l) { return { t: out.t, c: out.c, w: l.w, p: l.p }; });
        pushHistory();
        setInk(keep.slice(0, at + 1 - keys.length).concat(fresh, keep.slice(at + 1 - keys.length)));
        return function () {
          if (!page() || page().id !== id) return;
          var cur = page().ink || [], rest = cur.filter(function (x) { return fresh.indexOf(x) < 0; });
          pushHistory();
          setInk(rest.concat(ink.filter(function (x) { return keys.indexOf(C.keyOf(x)) >= 0; })));
        };
      }
    });
  }

  /* ---------- الواجهة ---------- */

  var ICONS = {
    laser: '<g fill="none" stroke="#ff3b30" stroke-width="2.4" stroke-linecap="round"><circle cx="17" cy="7" r="3" fill="#ff3b30"/><path d="M13 11 9 15"/><path d="m6.5 17.5-.5.5" opacity=".6"/><path d="M3.5 20.5h.01" opacity=".35"/></g>',
    pen: '<path d="M4 15c6-8 10 6 16-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    pencil: '<path d="M4 15c6-8 10 6 16-4" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>',
    marker: '<path d="M4 15c6-8 10 6 16-4" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".88"/>',
    highlighter: '<path d="M4 15c6-8 10 6 16-4" fill="none" stroke="#eab308" stroke-width="8" opacity=".5"/>',
    brush: '<path d="M3 15C8 5 14 17 21 9L22 11C14 20 8 8 3 15Z" fill="currentColor"/>',
    eraser: '<g transform="translate(0 -1) scale(.9)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></g>',
    move: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20"/><path d="m15 19-3 3-3-3"/><path d="m19 9 3 3-3 3"/><path d="M2 12h20"/><path d="m5 9-3 3 3 3"/><path d="m9 5 3-3 3 3"/></g>',
    undo: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5 5.5 5.5 0 0 1-5.5 5.5H11"/></g>',
    clear: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></g>'
  };

  function svg(name, w, h) {
    var wide = ['pen', 'pencil', 'marker', 'highlighter', 'brush'].indexOf(name) >= 0;
    return '<svg viewBox="' + (wide ? '0 0 24 24' : '0 0 24 24') + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  function button(cls, name, label, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.innerHTML = svg(name, 22, 22);
    b.addEventListener('click', onClick);
    return b;
  }

  function syncBar() {
    [].forEach.call(bar.querySelectorAll('[data-tool]'), function (b) { b.classList.toggle('is-on', b.dataset.tool === settings.tool); });
    [].forEach.call(bar.querySelectorAll('[data-color]'), function (b) { b.classList.toggle('is-on', b.dataset.color === color()); });
    sizeInput.value = settings.size;
    sizeVal.textContent = settings.size;
    colorInput.value = color();
    live.style.pointerEvents = active && settings.tool !== 'move' ? 'auto' : 'none';
    live.style.cursor = settings.tool === 'eraser' ? 'cell' : 'crosshair';
  }

  function setTool(name) { settings.tool = name; saveSettings(); syncBar(); }

  function buildBar() {
    bar = document.createElement('div');
    bar.id = 'drawBar';
    bar.hidden = true;
    bar.setAttribute('dir', 'ltr');

    var tools = document.createElement('div');
    tools.className = 'draw-group';
    ORDER.forEach(function (name) {
      var b = button('draw-tool', name, t(name), function () { setTool(name); });
      b.dataset.tool = name;
      tools.appendChild(b);
    });

    var colors = document.createElement('div');
    colors.className = 'draw-group';
    PALETTE.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'draw-swatch';
      b.style.background = c;
      b.dataset.color = c;
      b.setAttribute('aria-label', c);
      b.addEventListener('click', function () {
        settings.color = c;
        if (settings.tool === 'eraser' || settings.tool === 'move') settings.tool = 'pen';
        saveSettings();
        syncBar();
      });
      colors.appendChild(b);
    });
    colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'draw-custom';
    colorInput.title = t('color');
    colorInput.setAttribute('aria-label', t('color'));
    colorInput.addEventListener('input', function () {
      settings.color = colorInput.value;
      if (settings.tool === 'eraser' || settings.tool === 'move') settings.tool = 'pen';
      saveSettings();
      syncBar();
    });
    colors.appendChild(colorInput);

    var size = document.createElement('div');
    size.className = 'draw-group';
    sizeInput = document.createElement('input');
    sizeInput.type = 'range';
    sizeInput.min = 1;
    sizeInput.max = 24;
    sizeInput.title = t('size');
    sizeInput.setAttribute('aria-label', t('size'));
    sizeVal = document.createElement('span');
    sizeVal.className = 'draw-size';
    sizeInput.addEventListener('input', function () {
      settings.size = Number(sizeInput.value);
      sizeVal.textContent = settings.size;
      saveSettings();
    });
    size.appendChild(sizeInput);
    size.appendChild(sizeVal);

    var actions = document.createElement('div');
    actions.className = 'draw-group';
    actions.appendChild(button('draw-tool', 'undo', t('undo'), undo));
    actions.appendChild(button('draw-tool', 'clear', t('clear'), function () {
      var pg = page();
      if (!pg.ink || !pg.ink.length || !confirm(t('clearConfirm'))) return;
      pushHistory();
      setInk([]);
    }));
    var done = document.createElement('button');
    done.type = 'button';
    done.className = 'draw-done';
    done.textContent = t('done');
    done.addEventListener('click', function () { setActive(false); });
    actions.appendChild(done);

    [tools, colors, size, actions].forEach(function (g) { bar.appendChild(g); });
    document.body.appendChild(bar);
  }

  function setActive(on) {
    active = on;
    bar.hidden = !on;
    document.body.classList.toggle('draw-on', on);
    drawBtn.classList.toggle('is-on', on);
    if (on && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (root.NoonerCorrect) { if (on) root.NoonerCorrect.hint(); else root.NoonerCorrect.close(); }
    syncBar();
  }

  function build() {
    base = document.createElement('canvas');
    live = document.createElement('canvas');
    base.id = 'inkBase';
    live.id = 'inkLive';
    bctx = base.getContext('2d');
    lctx = live.getContext('2d');
    PAGE.appendChild(base);
    PAGE.appendChild(live);

    buildBar();

    drawBtn = document.createElement('button');
    drawBtn.type = 'button';
    drawBtn.id = 'drawBtn';
    drawBtn.className = 'icon';
    drawBtn.title = t('draw');
    drawBtn.setAttribute('aria-label', t('draw'));
    drawBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.17 6.81a1 1 0 0 0-3.99-3.99L3.84 16.17a2 2 0 0 0-.5.83l-1.32 4.35a.5.5 0 0 0 .62.62l4.35-1.32a2 2 0 0 0 .83-.5z"/><path d="m15 5 4 4"/></svg>';
    var lang = document.getElementById('langBtn');
    if (lang && lang.parentNode) lang.parentNode.insertBefore(drawBtn, lang);
    drawBtn.addEventListener('click', function () { setActive(!active); });

    root.NoonerLaser.attach(live, function () { return active && settings.tool === 'laser'; }, function () { return { c: settings.color, w: settings.size + 2 }; });
    if (root.NoonerCorrect) held = root.NoonerCorrect.holder(onHold);
    /* الضغط المطوّل بالقلم أو الإصبع يفتح قائمة النظام، ونحتاجه للتثبيت. */
    live.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    live.addEventListener('pointerdown', onDown);
    live.addEventListener('pointermove', onMove);
    live.addEventListener('pointerup', onUp);
    live.addEventListener('pointercancel', onUp);

    document.addEventListener('keydown', function (e) {
      if (!active) return;
      if (e.key === 'Escape') { setActive(false); return; }
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.stopPropagation();
        undo();
      }
    }, true);

    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { resize(); });
      ro.observe(COLUMN);
      ro.observe(PAGE);
    }
    window.addEventListener('resize', resize);
    resize();
    syncBar();
  }

  root.NoonerDraw = {
    /* يُستدعى بعد كل عرض للصفحة أو استبدال للحالة من المزامنة. */
    refresh: function () {
      if (!base) return;
      if (page() && page().board) { if (active) setActive(false); return; }
      var id = page() && page().id;
      if (id !== historyPage) { history = []; historyPage = id; if (root.NoonerCorrect) root.NoonerCorrect.close(); }
      resize();
    }
  };

  if (root.Nooner) build();
  else document.addEventListener('DOMContentLoaded', function () { if (root.Nooner) build(); });
})(typeof window !== 'undefined' ? window : globalThis);
