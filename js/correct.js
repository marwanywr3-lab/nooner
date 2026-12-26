/* LINA Correct: ترسم أو تكتب بالقلم ثم تثبّته لحظة، فيترتب ما كتبته في مكانه.
   الأشكال تُعرف على الجهاز (shapes.js). الحروف والأرقام والكلمات تُرسل صورتها وحدها إلى الخادم، بعد موافقة المستخدم،
   ثم نعيد كتابتها بخط يد أوضح كخطوط قلم عادية، فتعمل معها الممحاة والتراجع والمزامنة مثل أي رسم.
   الصفحة (draw.js) واللوح (board.js) يمرران "target": الخطوط، والمكان على الشاشة، ودالة الاستبدال. */
(function (root) {
  'use strict';
  var KEY = 'nooner.correct.v1', FONT = 'NoonerHand', EM = 150;
  var HOLDS = { short: 400, normal: 600, long: 900 };
  var S = root.NoonerShapes || (typeof require === 'function' ? require('./shapes.js') : null);

  var T = {
    ar: { name: 'LINA Correct', all: 'أشكال وكتابة', shapes: 'أشكال فقط', off: 'مطفي', what: 'وش يصحح', hold: 'مدة تثبيت القلم', short: 'قصيرة', normal: 'عادية', long: 'طويلة',
      hint: 'ارسم أو اكتب، ثم ثبّت القلم لحظة على آخر نقطة، وLINA Correct يرتبها.',
      ask: 'تبغى LINA Correct يرتب كتابتك؟', askBody: 'نرسل صورة الكلمة اللي تثبّت عليها فقط إلى Anthropic عشان تنقرأ. ما نرسل صفحتك، ولا أي شي من الصفحات المقفلة.', later: ' تقدر تغيّرها من الإعدادات.',
      yes: 'شغّلها', no: 'أشكال فقط', back: 'رجّع خطي', reading: 'LINA Correct يقرأ...', done: 'LINA Correct رتّبها',
      unsure: 'مو متأكد من القراءة: ', use: 'استخدمها', none: 'ما قدرت أقرأها. كتابتك مثل ما هي.', locked: 'الصفحة مقفلة، فما نرسل كتابتها. الأشكال فقط تترتب هنا.',
      signin: 'سجّل دخول عشان يقرأ LINA Correct كتابتك.', limit: 'وصلت حد اليوم لتصحيح الكتابة. الأشكال ما زالت تشتغل.', notReady: 'تصحيح الكتابة ما تفعّل بعد. الأشكال تشتغل.', fail: 'ما قدرت أوصل للخادم. كتابتك مثل ما هي.' },
    en: { name: 'LINA Correct', all: 'Shapes and writing', shapes: 'Shapes only', off: 'Off', what: 'What to correct', hold: 'Pen hold time', short: 'Short', normal: 'Normal', long: 'Long',
      hint: 'Draw or write, then hold the pen still on the last point. LINA Correct tidies it.',
      ask: 'Let LINA Correct tidy your writing?', askBody: 'Only a picture of the word you hold on is sent to Anthropic to be read. Your page is not sent, and nothing from locked pages.', later: ' You can change this in Settings.',
      yes: 'Turn on', no: 'Shapes only', back: 'Restore mine', reading: 'LINA Correct is reading...', done: 'Tidied by LINA Correct',
      unsure: 'Not sure, it may say: ', use: 'Use it', none: 'I could not read that. Your writing is unchanged.', locked: 'This page is locked, so its writing is never sent. Only shapes are tidied here.',
      signin: 'Sign in so LINA Correct can read your writing.', limit: 'You reached today’s limit for writing. Shapes still work.', notReady: 'Writing correction is not switched on yet. Shapes work.', fail: 'I could not reach the server. Your writing is unchanged.' }
  };
  function t(k) { return (T[(document.documentElement.lang || 'en').slice(0, 2)] || T.en)[k]; }

  /* mode: all أو shapes أو off، وask يعني لم يُسأل المستخدم بعد (الأشكال تعمل). */
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* افتراضي */ }
    return { mode: ['all', 'shapes', 'off'].indexOf(s.mode) >= 0 ? s.mode : 'ask', hold: HOLDS[s.hold] ? s.hold : 'normal', hinted: s.hinted === true };
  }
  function set(k, v) { var s = load(); s[k] = v; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* ممتلئ */ } }

  /* ---------- أي خطوط تنتمي لنفس الكتابة ---------- */

  function median(a) { a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }

  /* list: [{key, p}] من الأقدم للأحدث. نجمع ما يجاور الأخير على نفس السطر. unit: كم وحدة رسم في بكسل الشاشة. */
  function group(list, lastKey, unit) {
    unit = unit || 1;
    var boxes = list.map(function (s) { return S.box(s.p); }), at = -1;
    list.forEach(function (s, i) { if (s.key === lastKey) at = i; });
    if (at < 0) return [];
    var tall = boxes.map(function (b) { return b.h; }).filter(function (h) { return h > 8 * unit; });
    var line = Math.min(160 * unit, Math.max(20 * unit, tall.length ? median(tall) : 24 * unit));
    var inside = {}, b = Object.assign({}, boxes[at]), grew = true, n = 1;
    inside[at] = true;
    while (grew && n < 150) {
      grew = false;
      for (var i = 0; i < list.length; i++) {
        var q = boxes[i];
        if (inside[i] || (q.w > line * 3.5 && q.h > line * 2.5)) continue;
        var dx = Math.max(0, q.x - (b.x + b.w), b.x - (q.x + q.w)), dy = Math.max(0, q.y - (b.y + b.h), b.y - (q.y + q.h));
        var mid = q.y + q.h / 2, slack = line * 0.45;
        var same = b.h < line * 0.5 ? dy < line : mid > b.y - slack && mid < b.y + b.h + slack;
        if (!same || dx > Math.max(34 * unit, line * 1.2)) continue;
        inside[i] = true; n++; grew = true;
        var x2 = Math.max(b.x + b.w, q.x + q.w), y2 = Math.max(b.y + b.h, q.y + q.h);
        b.x = Math.min(b.x, q.x); b.y = Math.min(b.y, q.y); b.w = x2 - b.x; b.h = y2 - b.y;
      }
    }
    return list.filter(function (s, i) { return inside[i]; });
  }
  function around(list) { return S.box(list.reduce(function (o, s) { return o.concat(s.p); }, [])); }

  /* ---------- من نص إلى خطوط قلم ---------- */

  /* ترقيق (Zhang-Suen): يبقى من كل حرف خط وسطه بعرض نقطة. mask: 1 حبر. */
  function thin(mask, w, h) {
    var ink = [], changed = true, i;
    for (i = 0; i < mask.length; i++) if (mask[i]) ink.push(i);
    while (changed) {
      changed = false;
      for (var pass = 0; pass < 2; pass++) {
        var drop = [];
        for (var k = 0; k < ink.length; k++) {
          i = ink[k];
          var a = mask[i - w], b = mask[i - w + 1], c = mask[i + 1], d = mask[i + w + 1], e = mask[i + w], f = mask[i + w - 1], g = mask[i - 1], j = mask[i - w - 1];
          var n = a + b + c + d + e + f + g + j;
          if (n < 2 || n > 6) continue;
          var turns = (!a && b) + (!b && c) + (!c && d) + (!d && e) + (!e && f) + (!f && g) + (!g && j) + (!j && a);
          if (turns !== 1) continue;
          if (pass ? a * c * g || a * e * g : a * c * e || c * e * g) continue;
          drop.push(i);
        }
        if (drop.length) { changed = true; drop.forEach(function (x) { mask[x] = 0; }); ink = ink.filter(function (x) { return mask[x]; }); }
      }
    }
    return ink;
  }

  /* نمشي على الخط الرفيع كما يمشي القلم: من طرف، ونكمل في أقرب اتجاه عند التقاطع. */
  function walk(mask, w, ink) {
    var left = {}, paths = [], dirs = [1, w + 1, w, w - 1, -1, -w - 1, -w, -w + 1];
    ink.forEach(function (i) { left[i] = true; });
    function near(i) { return dirs.filter(function (d) { return mask[i + d]; }); }
    function follow(start) {
      var path = [start], i = start, hx = 0, hy = 0;
      delete left[i];
      dirs.some(function (d) { if (mask[i + d] && !left[i + d]) { path.unshift(i + d); return true; } return false; });
      for (;;) {
        var best = null, score = -9;
        dirs.forEach(function (d) {
          if (!left[i + d]) return;
          var x = (i + d) % w - i % w, y = Math.floor((i + d) / w) - Math.floor(i / w), l = Math.hypot(x, y), h = Math.hypot(hx, hy);
          var v = (h ? (x * hx + y * hy) / (l * h) : 0) - (l > 1 ? 0.05 : 0);
          if (v > score) { score = v; best = i + d; }
        });
        if (best === null) break;
        hx = hx * 0.75 + (best % w - i % w); hy = hy * 0.75 + (Math.floor(best / w) - Math.floor(i / w));
        i = best; path.push(i); delete left[i];
      }
      /* نلصق النهاية بما تلامسه، فتنغلق الحلقات مثل "و" و"o". */
      var recent = path.slice(-4);
      dirs.some(function (d) { if (mask[i + d] && !left[i + d] && recent.indexOf(i + d) < 0) { path.push(i + d); return true; } return false; });
      return path;
    }
    ink.filter(function (i) { return near(i).length === 1; }).forEach(function (i) { if (left[i]) paths.push(follow(i)); });
    ink.forEach(function (i) { if (left[i]) paths.push(follow(i)); });
    return paths.map(function (p) { return p.map(function (i) { return [i % w, Math.floor(i / w)]; }); });
  }

  function smooth(p) {
    if (p.length < 5) return p;
    var loop = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 2.9, n = p.length;
    return p.map(function (q, i) {
      if (!loop && (i < 1 || i > n - 2)) return q;
      var r = loop ? 3 : Math.min(3, i, n - 1 - i), x = 0, y = 0;
      for (var k = -r; k <= r; k++) { var o = p[loop ? (i + k + n) % n : i + k]; x += o[0]; y += o[1]; }
      return [x / (2 * r + 1), y / (2 * r + 1)];
    });
  }

  /* صورة الحروف ← خطوط. النقاط (نقط العربي، i) تبقى نقطًا بحجمها. يرجع [{p, dot}] بوحدات الصورة. */
  function trace(mask, w, h) {
    var seen = new Uint8Array(mask.length), out = [], lines = new Uint8Array(mask.length), dirs = [1, w + 1, w, w - 1, -1, -w - 1, -w, -w + 1];
    var parts = [], count = 0;
    for (var i = 0; i < mask.length; i++) {
      if (!mask[i] || seen[i]) continue;
      var stack = [i], cells = [];
      seen[i] = 1;
      while (stack.length) { var c = stack.pop(); cells.push(c); for (var d = 0; d < 8; d++) { var o = c + dirs[d]; if (mask[o] && !seen[o]) { seen[o] = 1; stack.push(o); } } }
      parts.push(cells); count += cells.length;
    }
    void count;
    parts.forEach(function (cells) {
      if (cells.length < 6) return;
      var b = S.box(cells.map(function (c) { return [c % w, Math.floor(c / w)]; }));
      var long = Math.max(b.w, b.h) + 1, short = Math.min(b.w, b.h) + 1;
      if (long < EM * 0.17 && short > long * 0.6 && cells.length > long * short * 0.6) { out.push({ dot: Math.sqrt(cells.length * 4 / Math.PI), p: [[b.x + b.w / 2, b.y + b.h / 2]] }); return; }
      cells.forEach(function (c) { lines[c] = 1; });
    });
    walk(lines, w, thin(lines, w, h)).forEach(function (p) {
      if (p.length < 5) return;
      out.push({ dot: 0, p: S.simplify(smooth(p), 0.7) });
    });
    return out;
  }

  var RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;

  /* text بخط اليد داخل المستطيل b. يرجع [{p, w}] بنفس وحداته. width: سماكة قلم المستخدم. */
  function write(text, b, width) {
    return document.fonts.load('100 ' + EM + 'px ' + FONT, text).then(function () {
      var font = '100 ' + EM + 'px ' + FONT + ', system-ui, sans-serif', c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
      x.font = font;
      var m = x.measureText(text), pad = EM * 0.6;
      c.width = Math.min(12000, Math.ceil(m.width + pad * 2)); c.height = Math.ceil(EM * 2.8);
      x = c.getContext('2d', { willReadFrequently: true });
      x.font = font; x.direction = RTL.test(text) ? 'rtl' : 'ltr'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      x.fillText(text, pad, EM * 1.7);
      var px = x.getImageData(0, 0, c.width, c.height).data, mask = new Uint8Array(c.width * c.height);
      for (var i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] > 110 ? 1 : 0;
      for (i = 0; i < c.width; i++) mask[i] = mask[mask.length - 1 - i] = 0;
      for (i = 0; i < c.height; i++) mask[i * c.width] = mask[i * c.width + c.width - 1] = 0;
      var parts = trace(mask, c.width, c.height);
      if (!parts.length) return [];
      var f = around(parts), W = Math.max(b.w, b.h * 0.5), H = Math.max(b.h, b.w * 0.16);
      var k = Math.min(H * 1.15 / Math.max(f.h, 1), W * 1.12 / Math.max(f.w, 1));
      var left = RTL.test(text) ? b.x + b.w - f.w * k : b.x, top = b.y + b.h / 2 - f.h * k / 2;
      if (b.w < b.h * 0.5) left = b.x + b.w / 2 - f.w * k / 2;
      var pen = Math.max(0.8, Math.min(width, EM * k * 0.13)), r = function (n) { return Math.round(n * 10) / 10; };
      return parts.map(function (s) {
        var p = s.p.map(function (q) { return [r(left + (q[0] - f.x) * k), r(top + (q[1] - f.y) * k)]; });
        if (s.dot) p[0].push(r(Math.max(pen * 1.25, s.dot * k)));
        return { p: p, w: r(pen) };
      });
    });
  }

  /* صورة صغيرة بخلفية بيضاء للخطوط المحددة فقط. */
  function picture(list, b) {
    var k = Math.min(1100 / Math.max(b.w, 1), 190 / Math.max(b.h, 1), 4), pad = 16, c = document.createElement('canvas');
    c.width = Math.round(b.w * k + pad * 2); c.height = Math.round(b.h * k + pad * 2);
    c.width = Math.max(56, c.width); c.height = Math.max(56, c.height);
    var x = c.getContext('2d'), ox = (c.width - b.w * k) / 2 - b.x * k, oy = (c.height - b.h * k) / 2 - b.y * k;
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = x.fillStyle = '#000'; x.lineCap = x.lineJoin = 'round';
    list.forEach(function (s) {
      var lw = Math.max(3, Math.min(s.w * k, b.h * k * 0.09, 12)), p = s.p;
      x.lineWidth = lw; x.beginPath();
      if (p.length === 1) { x.arc(p[0][0] * k + ox, p[0][1] * k + oy, lw * 0.8, 0, 7); x.fill(); return; }
      p.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q[0] * k + ox, q[1] * k + oy); });
      x.stroke();
    });
    return c.toDataURL('image/png').split(',')[1];
  }

  /* ---------- الواجهة ---------- */

  var tag = null, tagTimer = 0;
  function closeTag() { clearTimeout(tagTimer); if (tag) { tag.remove(); tag = null; } }
  function showTag(cls, rect, kids, ms) {
    closeTag();
    tag = document.createElement('div');
    tag.className = 'lc-tag ' + cls;
    tag.setAttribute('role', 'status');
    tag.setAttribute('dir', document.documentElement.dir || 'ltr');
    kids.forEach(function (n) { tag.appendChild(n); });
    document.body.appendChild(tag);
    var w = tag.offsetWidth, h = tag.offsetHeight, y = rect.y + rect.h + 12;
    if (y + h > innerHeight - 90) y = rect.y - h - 12;
    tag.style.left = Math.max(8, Math.min(innerWidth - w - 8, rect.x + rect.w / 2 - w / 2)) + 'px';
    tag.style.top = Math.max(8, Math.min(innerHeight - h - 8, y)) + 'px';
    if (ms) tagTimer = setTimeout(closeTag, ms);
  }
  function node(name, cls, text, run) {
    var n = document.createElement(name);
    if (cls) n.className = cls;
    n.textContent = text;
    if (run) { n.type = 'button'; n.addEventListener('click', run); }
    return n;
  }
  /* الرسائل بجانب الكتابة نفسها: أسفل الشاشة يغطيه شريط الرسم. */
  function say(rect, text, action, run) {
    showTag('lc-say', rect, [node('span', '', text)].concat(action ? [node('button', '', action, function () { closeTag(); run(); })] : []), action ? 12000 : 4500);
  }

  function apply(target, list, out) {
    var keys = list.map(function (s) { return s.key; });
    var rect = target.screen(out.shape ? around(out.lines) : around(list)), back = target.replace(keys, out);
    if (!back) return;
    if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* غير مسموح */ }
    showTag('lc-done', rect, [node('span', '', t('done')), node('button', '', t('back'), function () {
      closeTag();
      back();
      /* من رجّع خطه لا يريد تحويله مع الكلمة التالية. */
      keys.forEach(function (k) { delete times[k]; });
    })], 6000);
  }
  function applyShape(target, list, shape) {
    var last = list[list.length - 1];
    apply(target, list, { shape: shape, t: last.t, c: last.c, lines: S.toStrokes(shape).map(function (p) { return { p: p, w: last.w }; }) });
  }

  var busy = 0;
  function read(target, list) {
    var b = around(list), id = ++busy, last = list[list.length - 1], mean = median(list.map(function (s) { return s.w; }));
    function put(text) {
      return write(text, b, mean).then(function (lines) { if (lines.length) apply(target, list, { t: last.t, c: last.c, lines: lines }); else say(target.screen(b), t('none')); });
    }
    showTag('lc-wait', target.screen(b), [node('span', '', t('reading'))]);
    return root.NoonerSync.token().then(function (token) {
      if (!token) throw new Error('signin');
      return fetch(root.NoonerSync.syncUrl().replace(/\/$/, '') + '/api/correct', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ image: picture(list, b) })
      });
    }).then(function (res) {
      if (!res.ok) throw new Error(String(res.status));
      return res.json();
    }).then(function (data) {
      if (id === busy) closeTag();
      if (!data.text) { say(target.screen(b), t('none')); return null; }
      /* الحرف الواحد نطبقه ولو كان تخمينًا، والرجوع بضغطة. الكلمة غير المؤكدة نسأل عنها. */
      if (!data.sure && data.text.length > 2) { say(target.screen(b), t('unsure') + '\u2068' + data.text + '\u2069', t('use'), function () { put(data.text); }); return null; }
      return put(data.text);
    }).catch(function (e) {
      if (id === busy) closeTag();
      say(target.screen(b), t({ signin: 'signin', 401: 'signin', 429: 'limit', 503: 'notReady', 404: 'notReady' }[e.message] || 'fail'));
    });
  }

  function consent(target, list) {
    var box = document.createElement('p');
    box.textContent = t('askBody') + t('later');
    var row = document.createElement('div');
    row.className = 'lc-row';
    row.appendChild(node('button', 'lc-yes', t('yes'), function () { closeTag(); set('mode', 'all'); read(target, list); }));
    row.appendChild(node('button', '', t('no'), function () { closeTag(); set('mode', 'shapes'); }));
    showTag('lc-ask', target.screen(around(list)), [node('strong', '', t('ask')), box, row]);
  }

  /* ---------- القرار ---------- */

  var times = {}, tried = {};
  function keyOf(s) { return s.id || [s.p.length, s.p[0], s.p[s.p.length - 1]].join('|'); }
  function stamp(s) { times[keyOf(s)] = Date.now(); }

  /* ماذا نفعل بما رُسم؟ {shape, list} أو {text: list} أو null. منفصلة كي تُختبر. */
  function decide(list, lastKey, unit, words) {
    unit = unit || 1;
    var last = list.filter(function (s) { return s.key === lastKey; })[0];
    if (!last) return null;
    var mine = S.box(last.p), size = Math.max(mine.w, mine.h) / unit;
    /* الأشكال الكبيرة المجاورة ليست جزءًا من الكلمة. */
    var near = group(list.filter(function (s) {
      if (s === last) return true;
      var q = S.box(s.p);
      return Math.max(q.w, q.h) / unit < 70 || !S.detect([s.p]);
    }), lastKey, unit);
    var others = near.filter(function (s) { return s !== last; }).map(function (s) { return S.box(s.p); });
    var tall = others.length ? Math.max.apply(0, others.map(function (b) { return b.h; })) : 0;
    /* حرف بين حروف: حجمه قريب منها. الخط الطويل تحت الكلمة أو الشكل حولها ليس حرفًا. */
    var letter = others.length > 0 && mine.h < tall * 1.8 && mine.w < tall * 3;
    var one = S.detect([last.p]);
    var min = one && one.type === 'line' ? 100 : 70;
    if (one && !letter && (size >= min || !words)) return { shape: one, list: [last] };
    for (var k = 2; k <= 4 && k <= list.length; k++) {
      var some = list.slice(-k), b = around(some), many = S.detect(some.map(function (s) { return s.p; }));
      if (many && Math.max(b.w, b.h) / unit >= (words ? 80 : 40)) return { shape: many, list: some };
    }
    if (one && !letter && !words) return { shape: one, list: [last] };
    var ink = around(near);
    return Math.max(ink.w, ink.h) / unit >= 9 ? { text: near } : null;
  }

  /* ما ثبّت عليه المستخدم من قبل انتهى، ولا يدخل مع الرسمة التالية. إلا إذا كان الجديد صغيرًا بجانبه، مثل نقطة نسيها. */
  function fresh(list, lastKey, done) {
    var last = list.filter(function (s) { return s.key === lastKey; })[0], old = list.filter(function (s) { return done[s.key]; });
    if (!last || !old.length) return list;
    var b = S.box(last.p), near = Math.max.apply(0, old.map(function (s) { return S.box(s.p).h; }));
    var small = Math.max(b.w, b.h) < near * 0.4;
    return small ? list : list.filter(function (s) { return !done[s.key] || s === last; });
  }

  /* target: {strokes(): [{id?, t, p, w, c}], last, unit, locked, screen(box), replace(keys, out)} */
  function run(target) {
    var s = load();
    if (s.mode === 'off') return;
    var now = Date.now(), lastKey = keyOf(target.last);
    var list = target.strokes().filter(function (x) { return x.t !== 'highlighter' && now - (times[keyOf(x)] || 0) < 120000; })
      .map(function (x) { return { key: keyOf(x), t: x.t, p: x.p, w: x.w, c: x.c }; });
    list = fresh(list, lastKey, tried);
    var words = s.mode !== 'shapes' && !target.locked, what = decide(list, lastKey, target.unit, words);
    if (!what) return;
    (what.text || what.list).forEach(function (x) { tried[x.key] = true; });
    if (what.shape) applyShape(target, what.list, what.shape);
    else if (target.locked) { if (s.mode !== 'shapes') say(target.screen(around(what.text)), t('locked')); }
    else if (s.mode === 'ask') consent(target, what.text);
    else if (s.mode === 'all') read(target, what.text);
  }

  /* يستدعي fire إذا ثبت المؤشر في مكانه والقلم مضغوط. */
  function holder(fire) {
    var x = 0, y = 0, timer = 0;
    function arm() { clearTimeout(timer); timer = load().mode === 'off' ? 0 : setTimeout(fire, HOLDS[load().hold]); }
    return {
      down: function (e) { closeTag(); x = e.clientX; y = e.clientY; arm(); },
      move: function (e) { if (Math.hypot(e.clientX - x, e.clientY - y) > (e.pointerType === 'touch' ? 7 : 4)) { x = e.clientX; y = e.clientY; arm(); } },
      stop: function () { clearTimeout(timer); }
    };
  }

  function hint() {
    if (load().hinted || load().mode === 'off') return;
    set('hinted', true);
    root.Nooner.toast(t('hint'));
  }

  /* صفوف نافذة الإعدادات. pick من app.js. */
  function rows(pick) {
    var s = load(), mode = s.mode;
    return [
      pick(t('what'), [[t('all'), mode === 'all', function () { set('mode', 'all'); }], [t('shapes'), mode === 'shapes' || mode === 'ask', function () { set('mode', 'shapes'); }], [t('off'), mode === 'off', function () { set('mode', 'off'); }]]),
      pick(t('hold'), ['short', 'normal', 'long'].map(function (k) { return [t(k), s.hold === k, function () { set('hold', k); }]; }))
    ];
  }

  var api = { run: run, holder: holder, stamp: stamp, keyOf: keyOf, hint: hint, rows: rows, name: function () { return t('name'); }, about: function () { return t('askBody'); }, close: closeTag, write: write, picture: picture, group: group, decide: decide, fresh: fresh, trace: trace, T: T };
  root.NoonerCorrect = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
