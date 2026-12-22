/* القلم المؤقت: ترسم به أثناء الشرح ثم يتلاشى وحده. لا يُحفظ في الصفحة ولا يُزامَن ولا يدخل في التراجع. */
(function (root) {
  'use strict';
  var HOLD = 900, FADE = 600, RED = '#ff3b30';
  var canvas = null, ctx, strokes = [], drawing = null, released = 0, frame = 0;

  function fit() {
    var d = Math.min(devicePixelRatio || 1, 2), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  function path(p) {
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) ctx.lineTo(p[0][0] + 0.1, p[0][1]);
    for (var i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
    ctx.stroke();
  }

  /* الخطوط تبقى طالما ترسم، وتتلاشى معًا بعد آخر رفعة قلم، فتقدر تكتب كلمة كاملة. */
  function tick() {
    /* أُغلقت الشرائح والقلم ما زال مضغوطًا: لا تصل رفعة القلم، فننهي الخط هنا. */
    if (drawing && !drawing.on.isConnected) { drawing = null; released = performance.now(); }
    var age = drawing ? 0 : performance.now() - released, alpha = age < HOLD ? 1 : 1 - (age - HOLD) / FADE;
    fit();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (alpha <= 0) { strokes = []; frame = 0; canvas.remove(); return; }
    ctx.lineCap = ctx.lineJoin = 'round';
    strokes.forEach(function (s) {
      ctx.strokeStyle = s.c;
      ctx.globalAlpha = alpha * 0.25; ctx.lineWidth = s.w * 2.6; path(s.p);
      ctx.globalAlpha = alpha; ctx.lineWidth = s.w; path(s.p);
    });
    ctx.globalAlpha = 1;
    frame = requestAnimationFrame(tick);
  }

  /* on(): هل القلم مختار الآن. style(): {c, w} اختياري. */
  function attach(target, on, style) {
    var id = null, mine = null;
    target.addEventListener('pointerdown', function (e) {
      if (!on() || e.button !== 0 || e.target.closest('button, a, iframe, input')) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (id !== null) return;
      id = e.pointerId;
      try { target.setPointerCapture(id); } catch (err) { /* مصدر لا يدعم الالتقاط */ }
      if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'laser'; canvas.setAttribute('aria-hidden', 'true'); ctx = canvas.getContext('2d'); }
      (document.fullscreenElement || document.body).appendChild(canvas);
      var s = style ? style() : {};
      drawing = mine = { on: target, c: s.c || RED, w: s.w || 5, p: [[e.clientX, e.clientY]] };
      strokes.push(drawing);
      if (!frame) frame = requestAnimationFrame(tick);
    }, true);
    target.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id) return;
      e.stopImmediatePropagation();
      var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
      (list.length ? list : [e]).forEach(function (x) { mine.p.push([x.clientX, x.clientY]); });
    }, true);
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (name) {
      target.addEventListener(name, function (e) {
        if (e.pointerId !== id) return;
        e.stopImmediatePropagation();
        id = null; if (drawing === mine) drawing = null; released = performance.now();
      }, true);
    });
  }

  root.NoonerLaser = { attach: attach };
})(window);
