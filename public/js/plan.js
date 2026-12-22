/* المواعيد والتكرار والتذكيرات. بلا DOM كي يُختبر في node.
   المهمة كتلة todo لها اختياريًا: due (YYYY-MM-DD) وtime (HH:MM) وrep (day|week|month|year). */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Core;
  var DAY = 86400000, REMIND_AT = '09:00', HORIZON = 60, MAX_ITEMS = 200;
  var DONE = /^(done|completed?|finished|shipped|closed|تم|تمت|مكتمل|مكتملة|منجز|منجزة|منتهي|انتهى)$/i;

  function z(n) { return (n < 10 ? '0' : '') + n; }
  function date(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return C.dayTitle(d); }
  function plus(day, n) { var d = date(day); d.setDate(d.getDate() + n); return iso(d); }

  /* الموعد التالي بعد يوم after. mday يحفظ يوم الشهر الأصلي (31 مثلًا) حتى لا ينزلق إلى 28. */
  function next(due, rep, after, mday) {
    if (due > after) after = due;
    if (rep === 'day') return plus(after, 1);
    if (rep === 'week') {
      var gap = Math.round((date(after) - date(due)) / DAY);
      return plus(due, (Math.floor(gap / 7) + 1) * 7);
    }
    var step = rep === 'year' ? 12 : 1, p = due.split('-').map(Number), want = mday || p[2], out = due;
    for (var i = step; out <= after; i += step) {
      var last = new Date(p[0], p[1] + i, 0).getDate();
      out = iso(new Date(p[0], p[1] - 1 + i, Math.min(want, last)));
    }
    return out;
  }

  /* إنجاز مهمة: المتكررة تنتقل لموعدها التالي ويرجع التاريخ، وغيرها تُعلَّم منجزة. */
  function complete(b, today) {
    if (!b.rep || !b.due) { b.checked = true; return null; }
    var day = b.mday || Number(b.due.slice(8));
    b.due = next(b.due, b.rep, today, day);
    if (day > 28 && b.rep !== 'day' && b.rep !== 'week') b.mday = day;
    b.checked = false;
    return b.due;
  }

  function setDue(b, v) {
    ['due', 'time', 'rep'].forEach(function (k) { if (v[k]) b[k] = v[k]; else delete b[k]; });
    delete b.mday;
    if (!b.due) { delete b.time; delete b.rep; }
  }

  /* ---------- فهم الموعد المكتوب: "أدفع الإيجار كل شهر" ، "call Sara tomorrow at 5pm" ---------- */

  var WEEK = [
    ['الاحد', 'sunday', 'sun'], ['الاثنين', 'الاتنين', 'monday', 'mon'], ['الثلاثاء', 'الثلاثا', 'tuesday', 'tue'], ['الاربعاء', 'الاربعا', 'wednesday', 'wed'],
    ['الخميس', 'thursday', 'thu'], ['الجمعه', 'friday', 'fri'], ['السبت', 'saturday', 'sat']
  ];
  function weekday(word) {
    for (var i = 0; i < 7; i++) if (WEEK[i].indexOf(word) >= 0 || WEEK[i].indexOf('ال' + word) >= 0) return i;
    return -1;
  }
  function upcoming(today, wd, skipToday) {
    var gap = (wd - date(today).getDay() + 7) % 7;
    return plus(today, gap || !skipToday ? gap : 7);
  }
  function hour(h, m, half) {
    h = Number(h); m = Number(m || 0);
    if (h > 23 || m > 59) return null;
    var pm = /^(pm|م|مساء|العصر|المغرب|الليل)$/.test(half || ''), am = /^(am|ص|صباحا|الصبح|الفجر)$/.test(half || '');
    if (pm && h < 12) h += 12; else if (am && h === 12) h = 0;
    else if (!pm && !am && h >= 1 && h <= 6) h += 12; /* "الساعة 5" بلا صباح أو مساء تعني العصر */
    return z(h) + ':' + z(m);
  }

  /* كل قاعدة: تعبير على نص مطوي، ودالة تعبئ النتيجة وترجع false إن لم تصلح. */
  var RULES = [
    [/(?:كل يوم|يوميا|every ?day|daily)/, function (m, o) { o.rep = 'day'; }],
    [/(?:كل اسبوع|اسبوعيا|every week|weekly)/, function (m, o) { o.rep = 'week'; }],
    [/(?:كل شهر|شهريا|every month|monthly)/, function (m, o) { o.rep = 'month'; }],
    [/(?:كل سنه|سنويا|every year|yearly)/, function (m, o) { o.rep = 'year'; }],
    [/(?:كل|every) ([^\s\d]+)/, function (m, o, today) { var w = weekday(m[1]); if (w < 0) return false; o.rep = 'week'; o.due = upcoming(today, w); }],
    [/(?:بعد بكره|بعد بكرا|بعد غد|(?:the )?day after tomorrow)/, function (m, o, today) { o.due = plus(today, 2); }],
    [/(?:بكره|بكرا|غدا|tomorrow)/, function (m, o, today) { o.due = plus(today, 1); }],
    [/(?:اليوم|today)/, function (m, o, today) { o.due = today; }],
    [/(?:يوم|on|next) ([^\s\d]+)/, function (m, o, today) { var w = weekday(m[1]); if (w < 0) return false; o.due = upcoming(today, w, true); }],
    [/(\d{4}-\d{2}-\d{2})/, function (m, o) { if (!C.isDay(m[1])) return false; o.due = m[1]; }],
    [/(?:الساعه|at) (\d{1,2})(?::(\d{2}))? ?(am|pm|ص|م|صباحا|مساء|الصبح|الفجر|العصر|المغرب|الليل)?/, function (m, o) { var h = hour(m[1], m[2], m[3]); if (!h) return false; o.time = h; }],
    [/(\d{1,2})(?::(\d{2}))? ?(am|pm)/, function (m, o) { var h = hour(m[1], m[2], m[3]); if (!h) return false; o.time = h; }],
    [/(\d{1,2}):(\d{2})/, function (m, o) { if (+m[1] > 23 || +m[2] > 59) return false; o.time = z(+m[1]) + ':' + m[2]; }]
  ];

  /* طي يحافظ على الطول تمامًا، حتى نقص النص الأصلي بنفس المواضع. */
  function flat(s) {
    return s.toLowerCase().replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x660); })
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\s،,]/g, ' ');
  }

  /* نقرأ الموعد من طرفي الجملة فقط، حتى لا نقص كلمة من وسطها. */
  function parse(text, now) {
    var today = iso(now), out = {}, s = String(text || '').replace(/[\u064B-\u065F\u0670]/g, '').trim(), original = String(text || '').trim(), hit = true;
    while (hit && s) {
      hit = false;
      var f = flat(s);
      if (f.length !== s.length) break;
      for (var i = 0; i < RULES.length && !hit; i++) {
        var src = RULES[i][0].source;
        [new RegExp('(?:^| )(?:' + src + ')$'), new RegExp('^(?:' + src + ')(?= |$)')].some(function (re, end) {
          var m = f.match(re), trial = Object.assign({}, out);
          if (!m || RULES[i][1](m, trial, today) === false) return false;
          if (Object.keys(trial).some(function (k) { return k in out && trial[k] !== out[k]; })) return false;
          out = trial;
          s = (end ? s.slice(m[0].length) : s.slice(0, m.index)).replace(/^[\s،,]+|[\s،,]+$/g, '');
          hit = true;
          return true;
        });
      }
    }
    if (!out.due && !out.time && !out.rep) return { text: original };
    if (!out.due) {
      var passed = out.time && out.time <= z(now.getHours()) + ':' + z(now.getMinutes());
      out.due = passed ? plus(today, 1) : today;
    }
    out.text = s || original;
    return out;
  }

  /* ---------- كل المهام من كل الصفحات ---------- */

  function rowDone(d, row) {
    return d.cols.some(function (c) { return (c.t === 'check' && row.c[c.id] === true) || (c.t === 'select' && DONE.test(String(row.c[c.id] || '').trim())); });
  }

  /* كيف تُنجز صف قاعدة البيانات: مربع أو حالة "تم"، أو null إن لم يوجد. */
  function finishRow(d, row) {
    var check = d.cols.filter(function (c) { return c.t === 'check'; })[0];
    if (check) { row.c[check.id] = true; return true; }
    return d.cols.some(function (c) {
      var done = c.t === 'select' && (c.o || []).filter(function (o) { return DONE.test(o.trim()); })[0];
      if (done) row.c[c.id] = done;
      return !!done;
    });
  }

  function tasks(state) {
    var out = [];
    state.order.forEach(function (id) {
      var p = state.pages[id];
      if (!p || p.lock || p.board || !C.isLive(state, id)) return;
      p.blocks.forEach(function (b) {
        if (b.type === 'todo' && !b.checked) {
          var text = C.textOf(b.html).trim();
          if (text) out.push({ id: b.id, page: p, block: b, text: text, due: b.due || '', time: b.time || '', rep: b.rep || '' });
        } else if (b.type === 'database') {
          var col = b.data.cols.filter(function (c) { return c.t === 'date'; })[0], name = b.data.cols.filter(function (c) { return c.t === 'text'; })[0];
          if (!col) return;
          b.data.rows.forEach(function (r) {
            if (r.c[col.id] && !rowDone(b.data, r)) out.push({ id: r.id, page: p, block: b, row: r, text: String((name && r.c[name.id]) || p.title || ''), due: r.c[col.id], time: '', rep: '' });
          });
        }
      });
    });
    return out;
  }

  function agenda(state, today) {
    var week = plus(today, 7), g = { late: [], today: [], soon: [], none: [] };
    tasks(state).forEach(function (x) {
      if (!x.due) g.none.push(x);
      else if (x.due < today) g.late.push(x);
      else if (x.due === today) g.today.push(x);
      else if (x.due <= week) g.soon.push(x);
    });
    var by = function (a, b) { return (a.due + (a.time || '99')) < (b.due + (b.time || '99')) ? -1 : 1; };
    g.late.sort(by); g.today.sort(by); g.soon.sort(by);
    return g;
  }

  /* مواعيد التنبيه القادمة بالوقت المحلي. المتكررة تُفرد لعدة مرات كي تصل حتى لو لم يُفتح التطبيق. */
  function reminders(state, now) {
    var out = [], end = now + HORIZON * DAY;
    tasks(state).forEach(function (x) {
      var due = x.due, n = 0, t = (x.time || REMIND_AT).split(':');
      while (due && n++ < 40) {
        var d = date(due); d.setHours(+t[0], +t[1], 0, 0);
        if (+d > end || (x.page.expiresAt && +d >= x.page.expiresAt)) break;
        if (+d > now) out.push({ id: x.id + '-' + due, at: +d, title: x.text.replace(/\s+/g, ' ').slice(0, 140), page: x.page.id });
        if (!x.rep) break;
        due = next(due, x.rep, +d < now ? plus(iso(new Date(now)), -1) : due, x.block.mday || Number(x.due.slice(8)));
      }
    });
    return out.sort(function (a, b) { return a.at - b.at; }).slice(0, MAX_ITEMS);
  }

  var api = { next: next, complete: complete, setDue: setDue, parse: parse, tasks: tasks, agenda: agenda, reminders: reminders, finishRow: finishRow, plus: plus, date: date, REPEATS: ['day', 'week', 'month', 'year'] };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NoonerPlan = api;
})(typeof window !== 'undefined' ? window : globalThis);
