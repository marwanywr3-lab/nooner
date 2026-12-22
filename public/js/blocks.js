/* كتل العمل: جدول، قاعدة بيانات (جدول / لوحة / تقويم)، صورة، رابط، مؤقّت تركيز.
   كل كتلة تحمل بياناتها في b.data، وتتحقق منها Core.cleanData عند التحميل والمزامنة. */
(function (root) {
  'use strict';

  var C = root.Core;
  var t = function (k, v) { return root.I18n.t(k, v); };
  var CHIPS = ['#3b82f6', '#f59e0b', '#22c55e', '#ef4444', '#8b5cf6', '#14b8a6', '#ec4899', '#a8a29e'];

  function el(tag, props, kids) {
    var n = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'class') n.className = props[k];
      else if (k === 'icon' || k === 'size') return;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), props[k]);
      else n.setAttribute(k, props[k]);
    });
    if (tag === 'button' && !n.hasAttribute('type')) n.type = 'button';
    if (props && props.icon) n.insertBefore(root.Icons.icon(props.icon, props.size || 16), n.firstChild);
    (kids || []).forEach(function (k) { n.appendChild(k); });
    return n;
  }

  function btn(label, icon, onClick, cls) {
    return el('button', { class: 'wk-btn ' + (cls || ''), icon: icon, title: label, 'aria-label': label, onclick: onClick }, label ? [el('span', { text: label })] : []);
  }

  /* ---------- نافذة صغيرة مشتركة (تستعملها قاعدة البيانات واللوح) ---------- */

  function modal(title, body, actions) {
    var wrap = el('div', { class: 'wk-modal' });
    var box = el('div', { class: 'wk-box', role: 'dialog', 'aria-label': title });
    var close = function () { wrap.remove(); document.removeEventListener('keydown', onKey, true); if (box.onclose) box.onclose(); };
    var onKey = function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    box.appendChild(el('div', { class: 'wk-head' }, [el('strong', { text: title }), el('button', { class: 'wk-x', 'aria-label': t('w_cancel'), icon: 'x', onclick: close })]));
    body.forEach(function (n) { box.appendChild(n); });
    if (actions && actions.length) box.appendChild(el('div', { class: 'wk-actions' }, actions));
    wrap.appendChild(box);
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(wrap);
    var first = box.querySelector('input,select,textarea');
    if (first) first.focus();
    return { close: close, box: box };
  }

  /* ---------- صور: ضغط قبل الحفظ كي لا تثقل المزامنة ---------- */

  function compressImage(file, maxSide, maxLen) {
    maxSide = maxSide || 1400;
    maxLen = maxLen || 680000;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('type')); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        var quality = 0.84;
        for (var attempt = 0; attempt < 6; attempt++) {
          var canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
          canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          var out = canvas.toDataURL('image/webp', quality);
          if (out.indexOf('data:image/webp') !== 0) out = canvas.toDataURL('image/jpeg', quality);
          if (out.length <= maxLen) { resolve(out); return; }
          scale *= 0.75;
          quality = Math.max(0.55, quality - 0.08);
        }
        reject(new Error('big'));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('read')); };
      img.src = url;
    });
  }

  function pickImage(done, api) {
    var input = el('input', { type: 'file', accept: 'image/*' });
    input.addEventListener('change', function () {
      if (!input.files[0]) return;
      compressImage(input.files[0]).then(done, function (e) { api.toast(t(e && e.message === 'big' ? 'w_imageBig' : 'w_imageBad')); });
    });
    input.click();
  }

  /* ---------- جدول ---------- */

  function tableBlock(b, api, host) {
    var d = b.data, focus = { r: d.rows.length - 1, c: 0 };
    var redraw = function () { host.textContent = ''; tableBlock(b, api, host); };
    /* خلية تبدأ بـ = تُحسب (SUM وAVG وMIN وMAX وCOUNT وA1+B2) وتعرض الناتج عند الخروج منها. */
    var shown = function (raw) {
      if (String(raw).charAt(0) !== '=') return raw;
      var v = C.evalFormula(d.rows, raw);
      return isNaN(v) ? '#ERR' : String(v);
    };
    var refreshFormulas = function () {
      host.querySelectorAll('tr').forEach(function (tr, r) {
        Array.prototype.forEach.call(tr.children, function (td, c) {
          var box = td.firstChild;
          if (box && box !== document.activeElement && String(d.rows[r][c]).charAt(0) === '=') box.textContent = shown(d.rows[r][c]);
        });
      });
    };
    var tbl = el('table', { class: 'wtable' });
    d.rows.forEach(function (row, r) {
      var tr = el('tr');
      row.forEach(function (cell, c) {
        var td = el(d.h && r === 0 ? 'th' : 'td');
        var box = el('div', { class: 'wcell', contenteditable: 'plaintext-only', dir: 'auto', role: 'textbox', 'aria-label': (r + 1) + ',' + (c + 1) });
        box.textContent = shown(cell);
        box.addEventListener('input', function () { d.rows[r][c] = box.textContent; api.touch(); refreshFormulas(); });
        box.addEventListener('focus', function () { focus = { r: r, c: c }; box.textContent = d.rows[r][c]; });
        box.addEventListener('blur', function () { box.textContent = shown(d.rows[r][c]); });
        box.addEventListener('keydown', function (e) {
          if (e.key !== 'Tab' && e.key !== 'Enter') return;
          if (e.key === 'Enter' && e.shiftKey) return;
          e.preventDefault();
          var nr = r, nc = c + (e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0);
          if (e.key === 'Enter') nr = r + 1;
          if (nc >= d.rows[0].length) { nc = 0; nr = r + 1; }
          if (nc < 0) { nc = d.rows[0].length - 1; nr = r - 1; }
          if (nr >= d.rows.length) { api.remember(); d.rows.push(d.rows[0].map(function () { return ''; })); api.touch(); redraw(); }
          if (nr < 0) return;
          var target = host.querySelectorAll('tr')[nr].children[nc].firstChild;
          target.focus();
        });
        td.appendChild(box);
        tr.appendChild(td);
      });
      tbl.appendChild(tr);
    });
    var change = function (fn) { api.remember(); fn(); api.touch(); redraw(); };
    var bar = el('div', { class: 'wk-bar' }, [
      btn(t('w_addRow'), 'plus', function () { change(function () { d.rows.splice(focus.r + 1, 0, d.rows[0].map(function () { return ''; })); }); }),
      btn(t('w_addCol'), 'plus', function () { change(function () { d.rows.forEach(function (row) { row.splice(focus.c + 1, 0, ''); }); }); }),
      btn(t('w_delRow'), 'trash-2', function () { if (d.rows.length > 1) change(function () { d.rows.splice(focus.r, 1); }); }),
      btn(t('w_delCol'), 'trash-2', function () { if (d.rows[0].length > 1) change(function () { d.rows.forEach(function (row) { row.splice(focus.c, 1); }); }); }),
      btn(t('w_header'), 'check', function () { change(function () { d.h = !d.h; }); }, d.h ? 'on' : '')
    ]);
    host.appendChild(el('div', { class: 'wtable-scroll' }, [tbl]));
    host.appendChild(bar);
  }

  /* ---------- قاعدة بيانات ---------- */

  function today() { var n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }
  function colOf(d, type) { return d.cols.filter(function (c) { return c.t === type; })[0]; }
  function chip(col, value) {
    var i = Math.max(0, (col.o || []).indexOf(value));
    return el('span', { class: 'wk-chip', text: value, style: 'background:' + CHIPS[i % CHIPS.length] + '33;color:' + CHIPS[i % CHIPS.length] });
  }
  function titleOfRow(d, row) { var c = colOf(d, 'text'); return (c && row.c[c.id]) || t('w_untitledItem'); }

  function fieldInput(d, col, row, onChange) {
    var v = row.c[col.id];
    var set = function (val) { if (val === '' || val === false || val === undefined) delete row.c[col.id]; else row.c[col.id] = val; onChange(); };
    if (col.t === 'check') { var cb = el('input', { type: 'checkbox' }); cb.checked = v === true; cb.addEventListener('change', function () { set(cb.checked); }); return cb; }
    if (col.t === 'select') {
      var sel = el('select', {}, [el('option', { value: '', text: '—' })].concat((col.o || []).map(function (o) { return el('option', { value: o, text: o }); })));
      sel.value = v || '';
      sel.addEventListener('change', function () { set(sel.value); });
      return sel;
    }
    var inp = el('input', { type: col.t === 'date' ? 'date' : col.t === 'number' ? 'number' : 'text', dir: 'auto' });
    inp.value = v || '';
    inp.addEventListener(col.t === 'text' ? 'input' : 'change', function () { set(inp.value); });
    return inp;
  }

  function editRow(d, row, api, done) {
    var rows = [];
    d.cols.forEach(function (col) { rows.push(el('label', { class: 'wk-field' }, [el('span', { text: col.n }), fieldInput(d, col, row, function () { api.touch(); })])); });
    var m = modal(titleOfRow(d, row), rows, [
      btn(t('w_deleteItem'), 'trash-2', function () { api.remember(); d.rows.splice(d.rows.indexOf(row), 1); api.touch(); m.close(); }, 'danger')
    ]);
    m.box.onclose = done;
  }

  function editCol(d, col, api, done) {
    var name = el('input', { type: 'text', value: col.n, dir: 'auto' });
    var type = el('select', {}, ['text', 'select', 'number', 'date', 'check'].map(function (x) { return el('option', { value: x, text: t('w_t' + x.charAt(0).toUpperCase() + x.slice(1)) }); }));
    type.value = col.t;
    var opts = el('input', { type: 'text', value: (col.o || []).join(', '), dir: 'auto' });
    var optsField = el('label', { class: 'wk-field' }, [el('span', { text: t('w_options') }), opts]);
    var sync = function () { optsField.hidden = type.value !== 'select'; };
    type.addEventListener('change', sync);
    sync();
    var m = modal(t('w_renameCol'), [
      el('label', { class: 'wk-field' }, [el('span', { text: t('w_colName') }), name]),
      el('label', { class: 'wk-field' }, [el('span', { text: t('w_colType') }), type]), optsField
    ], [
      btn(t('w_delCol'), 'trash-2', function () {
        if (d.cols.length < 2) return;
        api.remember(); d.cols = d.cols.filter(function (c) { return c !== col; });
        d.rows.forEach(function (r) { delete r.c[col.id]; });
        api.touch(); m.close();
      }, 'danger'),
      btn(t('ok'), 'check', function () {
        api.remember();
        col.n = name.value.slice(0, 60);
        col.t = type.value;
        if (col.t === 'select') col.o = opts.value.split(/[,،]/).map(function (s) { return s.trim().slice(0, 40); }).filter(Boolean).slice(0, 20);
        else delete col.o;
        api.touch(); m.close();
      }, 'primary')
    ]);
    m.box.onclose = done;
  }

  function newRow(d, extra) {
    var row = { id: C.uid(), c: {} };
    Object.keys(extra || {}).forEach(function (k) { row.c[k] = extra[k]; });
    d.rows.push(row);
    return row;
  }

  function databaseBlock(b, api, host) {
    var d = b.data;
    var redraw = function () { host.textContent = ''; databaseBlock(b, api, host); };
    var select = colOf(d, 'select'), dateCol = colOf(d, 'date');

    var views = el('div', { class: 'wk-tabs', role: 'tablist' }, [['table', 'table', 'w_viewTable'], ['board', 'kanban', 'w_viewBoard'], ['calendar', 'calendar', 'w_viewCal'], ['form', 'file-text', 'w_form']].map(function (v) {
      return el('button', { class: 'wk-tab' + (d.view === v[0] ? ' on' : ''), role: 'tab', 'aria-selected': String(d.view === v[0]), icon: v[1], size: 15, onclick: function () { d.view = v[0]; api.touch(); redraw(); } }, [el('span', { text: t(v[2]) })]);
    }));
    var add = btn(t('w_addItem'), 'plus', function () { api.remember(); var row = newRow(d, select && select.o && select.o[0] ? (function () { var o = {}; o[select.id] = select.o[0]; return o; })() : {}); api.touch(); editRow(d, row, api, redraw); }, 'primary');
    host.appendChild(el('div', { class: 'wk-top' }, [views, el('span', { class: 'grow' }), add]));

    var body = el('div', { class: 'wk-body' });
    host.appendChild(body);
    var open = function (row) { editRow(d, row, api, redraw); };

    if (d.view === 'form') formView(d, body, api, redraw);
    else if (d.view === 'board' && select) boardView(d, select, body, api, open, redraw);
    else if (d.view === 'calendar' && dateCol) calendarView(d, dateCol, body, api, open, redraw, host);
    else tableView(d, body, api, redraw);
  }

  /* نموذج: يعبّي حقول الأعمدة ويضيف صفًا جديدًا للقاعدة عند الإرسال. */
  function formView(d, body, api, redraw) {
    var draft = { id: 'draft', c: {} };
    var fields = d.cols.map(function (col) { return el('label', { class: 'wk-field' }, [el('span', { text: col.n }), fieldInput(d, col, draft, function () {})]); });
    var send = btn(t('w_submit'), 'check', function () {
      if (!Object.keys(draft.c).length) return;
      api.remember();
      newRow(d, draft.c);
      api.touch();
      api.toast(t('w_submitted'));
      redraw();
    }, 'primary');
    body.appendChild(el('div', { class: 'wk-form' }, fields.concat([send])));
  }

  function tableView(d, body, api, redraw) {
    var tbl = el('table', { class: 'wtable db' });
    var head = el('tr');
    d.cols.forEach(function (col) { head.appendChild(el('th', {}, [el('button', { class: 'wk-colbtn', title: t('w_renameCol'), onclick: function () { editCol(d, col, api, redraw); } }, [el('span', { text: col.n || '—' })])])); });
    head.appendChild(el('th', { class: 'narrow' }, [el('button', { class: 'wk-colbtn', 'aria-label': t('w_addCol'), title: t('w_addCol'), icon: 'plus', onclick: function () { api.remember(); d.cols.push({ id: C.uid(), n: '', t: 'text' }); api.touch(); redraw(); } })]));
    tbl.appendChild(head);
    d.rows.forEach(function (row) {
      var tr = el('tr');
      d.cols.forEach(function (col) { tr.appendChild(el('td', {}, [fieldInput(d, col, row, function () { api.touch(); if (col.t === 'select') redraw(); })])); });
      tr.appendChild(el('td', { class: 'narrow' }, [el('button', { class: 'wk-x', 'aria-label': t('w_deleteItem'), icon: 'x', size: 14, onclick: function () { api.remember(); d.rows.splice(d.rows.indexOf(row), 1); api.touch(); redraw(); } })]));
      tbl.appendChild(tr);
    });
    /* مجموع الأعمدة الرقمية: مفيد لتقدير النقاط والساعات. */
    var sums = d.cols.filter(function (c) { return c.t === 'number'; });
    if (sums.length && d.rows.length) {
      var foot = el('tr', { class: 'sum' });
      d.cols.forEach(function (col, i) {
        var total = d.rows.reduce(function (s, r) { return s + (parseFloat(r.c[col.id]) || 0); }, 0);
        foot.appendChild(el('td', { class: 'muted', text: col.t === 'number' ? t('w_total') + ': ' + (Math.round(total * 100) / 100) : '' }));
      });
      foot.appendChild(el('td'));
      tbl.appendChild(foot);
    }
    body.appendChild(el('div', { class: 'wtable-scroll' }, [tbl]));
  }

  function boardView(d, select, body, api, open, redraw) {
    var lanes = (select.o || []).concat(['']);
    var wrap = el('div', { class: 'kb' });
    lanes.forEach(function (lane) {
      var rows = d.rows.filter(function (r) { var v = r.c[select.id] || ''; return lane === '' ? (select.o || []).indexOf(v) < 0 : v === lane; });
      if (lane === '' && !rows.length) return;
      var col = el('div', { class: 'kb-col', 'data-lane': lane });
      col.appendChild(el('div', { class: 'kb-head' }, [lane ? chip(select, lane) : el('span', { class: 'muted', text: t('w_noStatus') }), el('span', { class: 'muted', text: String(rows.length) })]));
      var dateCol = colOf(d, 'date');
      rows.forEach(function (row) {
        var card = el('div', { class: 'kb-card', draggable: 'true', tabindex: '0' });
        card.appendChild(el('div', { class: 'kb-title', dir: 'auto', text: titleOfRow(d, row) }));
        var meta = el('div', { class: 'kb-meta' });
        d.cols.forEach(function (c) {
          if (c === select || c.t === 'text' || row.c[c.id] === undefined) return;
          if (c.t === 'select') meta.appendChild(chip(c, row.c[c.id]));
          else if (c.t === 'check') meta.appendChild(el('span', { class: 'muted', text: c.n + ' ✓' }));
          else meta.appendChild(el('span', { class: 'muted' + (c === dateCol && row.c[c.id] < today() ? ' late' : ''), text: row.c[c.id] }));
        });
        if (meta.childNodes.length) card.appendChild(meta);
        card.addEventListener('click', function () { open(row); });
        card.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(row); });
        card.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', row.id); e.dataTransfer.effectAllowed = 'move'; card.classList.add('drag'); });
        card.addEventListener('dragend', function () { card.classList.remove('drag'); });
        col.appendChild(card);
      });
      col.appendChild(el('button', { class: 'kb-add', icon: 'plus', size: 14, onclick: function () {
        api.remember();
        var o = {}; if (lane) o[select.id] = lane;
        var row = newRow(d, o); api.touch(); open(row);
      } }, [el('span', { text: t('w_addItem') })]));
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) {
        e.preventDefault();
        var row = d.rows.filter(function (r) { return r.id === e.dataTransfer.getData('text/plain'); })[0];
        if (!row) return;
        api.remember();
        if (lane) row.c[select.id] = lane; else delete row.c[select.id];
        api.touch(); redraw();
      });
      wrap.appendChild(col);
    });
    body.appendChild(el('div', { class: 'kb-scroll' }, [wrap]));
  }

  var calMonth = {};

  function calendarView(d, dateCol, body, api, open, redraw, host) {
    var key = host.getAttribute('data-bid') || 'x';
    var base = calMonth[key] || (calMonth[key] = new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    var lang = root.I18n.lang();
    var fmt = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' });
    var shift = function (n) { calMonth[key] = new Date(base.getFullYear(), base.getMonth() + n, 1); redraw(); };
    body.appendChild(el('div', { class: 'cal-nav' }, [
      el('button', { class: 'wk-x', 'aria-label': '<', icon: lang === 'ar' ? 'chevron-right' : 'chevron-left', onclick: function () { shift(-1); } }),
      el('strong', { text: fmt.format(base) }),
      el('button', { class: 'wk-x', 'aria-label': '>', icon: lang === 'ar' ? 'chevron-left' : 'chevron-right', onclick: function () { shift(1); } }),
      btn(t('w_today'), '', function () { delete calMonth[key]; redraw(); })
    ]));
    var grid = el('div', { class: 'cal' });
    var dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    for (var i = 0; i < 7; i++) grid.appendChild(el('div', { class: 'cal-dow', text: dayFmt.format(new Date(2023, 0, 1 + i)) }));
    var first = new Date(base.getFullYear(), base.getMonth(), 1 - base.getDay());
    for (var n = 0; n < 42; n++) {
      var day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + n);
      var iso = day.getFullYear() + '-' + String(day.getMonth() + 1).padStart(2, '0') + '-' + String(day.getDate()).padStart(2, '0');
      var cell = el('div', { class: 'cal-day' + (day.getMonth() !== base.getMonth() ? ' out' : '') + (iso === today() ? ' today' : ''), 'data-date': iso });
      cell.appendChild(el('span', { class: 'cal-num', text: String(day.getDate()) }));
      d.rows.filter(function (r) { return r.c[dateCol.id] === iso; }).forEach(function (row) {
        cell.appendChild(el('button', { class: 'cal-item', text: titleOfRow(d, row), onclick: function () { open(row); } }));
      });
      cell.addEventListener('dblclick', function (e) {
        if (e.target.closest('.cal-item')) return;
        var date = this.getAttribute('data-date');
        api.remember();
        var o = {}; o[dateCol.id] = date;
        var row = newRow(d, o); api.touch(); open(row);
      });
      grid.appendChild(cell);
    }
    body.appendChild(grid);
    var loose = d.rows.filter(function (r) { return !r.c[dateCol.id]; });
    if (loose.length) {
      body.appendChild(el('div', { class: 'muted cal-loose-title', text: t('w_unscheduled') }));
      body.appendChild(el('div', { class: 'cal-loose' }, loose.map(function (row) { return el('button', { class: 'cal-item', text: titleOfRow(d, row), onclick: function () { open(row); } }); })));
    }
  }

  /* ---------- صورة ---------- */

  function imageBlock(b, api, host) {
    var d = b.data;
    var redraw = function () { host.textContent = ''; imageBlock(b, api, host); };
    if (!d.src) {
      var url = el('input', { type: 'url', placeholder: t('w_imageUrl'), dir: 'ltr' });
      url.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (/^https:\/\//i.test(url.value.trim())) { api.remember(); d.src = url.value.trim(); api.touch(); redraw(); }
      });
      host.appendChild(el('div', { class: 'wk-drop' }, [
        btn(t('w_chooseImage'), 'image', function () { pickImage(function (src) { api.remember(); d.src = src; api.touch(); redraw(); }, api); }, 'primary'), url
      ]));
      return;
    }
    var img = el('img', { src: d.src, alt: d.cap, loading: 'lazy', style: 'width:' + d.w + '%' });
    var sizes = el('div', { class: 'wk-bar' }, [25, 50, 75, 100].map(function (w) { return btn(w + '%', '', function () { d.w = w; api.touch(); redraw(); }, d.w === w ? 'on' : ''); }).concat([
      btn(t('w_chooseImage'), 'image', function () { pickImage(function (src) { api.remember(); d.src = src; api.touch(); redraw(); }, api); }),
      btn(t('delete'), 'trash-2', function () { api.remember(); d.src = ''; api.touch(); redraw(); })
    ]));
    var cap = el('input', { class: 'wk-cap', type: 'text', placeholder: t('w_caption'), dir: 'auto', value: d.cap });
    cap.addEventListener('input', function () { d.cap = cap.value.slice(0, 300); api.touch(); });
    host.appendChild(el('figure', { class: 'wk-img' }, [img, cap]));
    host.appendChild(sizes);
  }

  /* ---------- رابط ---------- */

  function bookmarkBlock(b, api, host) {
    var d = b.data;
    var redraw = function () { host.textContent = ''; bookmarkBlock(b, api, host); };
    if (!d.url) {
      var input = el('input', { type: 'url', placeholder: t('w_pasteLink'), dir: 'ltr' });
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var v = input.value.trim();
        if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
        var clean = C.cleanData('bookmark', { url: v, title: '' });
        if (!clean.url) return;
        api.remember(); d.url = clean.url; api.touch(); redraw();
      });
      host.appendChild(el('div', { class: 'wk-drop' }, [input]));
      return;
    }
    var host2 = ''; try { host2 = new URL(d.url).hostname; } catch (e) { host2 = d.url; }
    var title = el('input', { class: 'wk-bm-title', type: 'text', placeholder: t('w_linkTitle'), dir: 'auto', value: d.title });
    title.addEventListener('input', function () { d.title = title.value.slice(0, 200); api.touch(); });
    var open = el('a', { class: 'wk-btn', href: d.url, target: '_blank', rel: 'noopener noreferrer', title: t('w_openLink') });
    open.appendChild(root.Icons.icon('arrow-up-right', 16));
    host.appendChild(el('div', { class: 'wk-bm' }, [
      root.Icons.icon('bookmark', 20), el('div', { class: 'wk-bm-main' }, [title, el('small', { dir: 'ltr', text: host2 })]), open,
      el('button', { class: 'wk-x', 'aria-label': t('delete'), icon: 'x', size: 14, onclick: function () { api.remember(); d.url = ''; api.touch(); redraw(); } })
    ]));
  }

  /* ---------- مؤقّت التركيز ---------- */

  var timers = {}, ticking = null, watchers = {};

  function beep() {
    try {
      var ctx = new (root.AudioContext || root.webkitAudioContext)();
      [0, 0.25, 0.5].forEach(function (when) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.15, ctx.currentTime + when); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + 0.2);
        o.start(ctx.currentTime + when); o.stop(ctx.currentTime + when + 0.22);
      });
    } catch (e) { /* بلا صوت */ }
  }

  function tick(api) {
    var any = false;
    Object.keys(timers).forEach(function (id) {
      var s = timers[id];
      if (!s.end) return;
      var left = s.end - Date.now();
      if (left <= 0) { s.end = null; s.left = 0; beep(); api.toast(t('w_timeUp')); }
      else { s.left = left; any = true; }
      if (watchers[id]) watchers[id]();
    });
    if (!any && ticking) { clearInterval(ticking); ticking = null; }
  }

  function timerBlock(b, api, host) {
    var d = b.data;
    var s = timers[b.id] || (timers[b.id] = { end: null, left: d.m * 60000 });
    if (!s.end && s.left <= 0) s.left = d.m * 60000;
    var time = el('div', { class: 'wk-time', role: 'timer' });
    var go = el('button', { class: 'wk-btn primary' });
    var show = function () {
      var sec = Math.ceil(s.left / 1000);
      time.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      go.textContent = '';
      go.appendChild(root.Icons.icon(s.end ? 'pause' : 'play', 16));
      go.appendChild(el('span', { text: s.end ? t('w_pause') : t('w_start') }));
    };
    watchers[b.id] = function () { if (host.isConnected) show(); };
    go.addEventListener('click', function () {
      if (s.end) { s.left = s.end - Date.now(); s.end = null; }
      else { s.end = Date.now() + (s.left > 0 ? s.left : d.m * 60000); if (!ticking) ticking = setInterval(function () { tick(api); }, 500); }
      show();
    });
    var mins = el('input', { type: 'number', min: '1', max: '180', value: String(d.m), 'aria-label': t('w_min') });
    mins.addEventListener('change', function () { d.m = Math.round(Math.min(180, Math.max(1, Number(mins.value) || 25))); mins.value = d.m; if (!s.end) s.left = d.m * 60000; api.touch(); show(); });
    host.appendChild(el('div', { class: 'wk-timer' }, [
      root.Icons.icon('timer', 22), time, go,
      btn(t('w_reset'), 'rotate-ccw', function () { s.end = null; s.left = d.m * 60000; show(); }),
      mins, el('span', { class: 'muted', text: t('w_min') })
    ]));
    show();
  }

  /* ---------- أدوات البرمجة: أوامر الشيل وشجرة الملفات ---------- */

  function copyText(text, api) {
    var ok = function () { api.toast(t('w_copied')); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(ok, function () {});
  }

  function commandBlock(b, api, host) {
    var d = b.data;
    var redraw = function () { host.textContent = ''; commandBlock(b, api, host); };
    var box = el('div', { class: 'wk-cmd' });
    d.lines.forEach(function (line, i) {
      var input = el('input', { type: 'text', class: 'wk-cmd-in' + (line.d ? ' done' : ''), dir: 'ltr', spellcheck: 'false', placeholder: t('w_cmdPh'), value: line.c });
      input.addEventListener('input', function () { line.c = input.value.slice(0, 500); api.touch(); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); api.remember(); d.lines.splice(i + 1, 0, { c: '', d: false }); api.touch(); redraw(); host.querySelectorAll('.wk-cmd-in')[i + 1].focus(); }
        else if (e.key === 'Backspace' && !input.value && d.lines.length > 1) { e.preventDefault(); api.remember(); d.lines.splice(i, 1); api.touch(); redraw(); var all = host.querySelectorAll('.wk-cmd-in'); all[Math.max(0, i - 1)].focus(); }
      });
      var done = el('input', { type: 'checkbox', 'aria-label': t('completeTask') });
      done.checked = line.d;
      done.addEventListener('change', function () { line.d = done.checked; api.touch(); input.classList.toggle('done', line.d); });
      box.appendChild(el('div', { class: 'wk-cmd-row' }, [done, el('span', { class: 'wk-prompt', text: '$' }), input,
        el('button', { class: 'wk-x', title: t('w_copy'), 'aria-label': t('w_copy'), icon: 'copy', size: 14, onclick: function () { copyText(line.c, api); } })]));
    });
    host.appendChild(box);
    host.appendChild(el('div', { class: 'wk-bar' }, [
      btn(t('w_addCmd'), 'plus', function () { api.remember(); d.lines.push({ c: '', d: false }); api.touch(); redraw(); host.querySelectorAll('.wk-cmd-in')[d.lines.length - 1].focus(); }),
      btn(t('w_copy'), 'copy', function () { copyText(d.lines.map(function (l) { return l.c; }).filter(Boolean).join('\n'), api); })
    ]));
  }

  var TREES = {
    w_pNode: 'my-app/\n├── src/\n│   ├── index.js\n│   └── routes/\n├── tests/\n├── package.json\n└── README.md',
    w_pPy: 'my_package/\n├── my_package/\n│   ├── __init__.py\n│   └── core.py\n├── tests/\n│   └── test_core.py\n├── pyproject.toml\n└── README.md',
    w_pWeb: 'site/\n├── public/\n│   ├── index.html\n│   ├── styles.css\n│   └── js/\n│       └── app.js\n├── server.js\n└── package.json'
  };

  function filetreeBlock(b, api, host) {
    var d = b.data;
    var area = el('textarea', { class: 'wk-tree', rows: String(Math.max(5, d.text.split('\n').length + 1)), dir: 'ltr', spellcheck: 'false', placeholder: t('w_treePh') });
    area.value = d.text;
    var count = el('span', { class: 'muted', text: '' });
    var upd = function () { var n = d.text ? d.text.split('\n').filter(function (l) { return l.trim(); }).length : 0; count.textContent = t('w_files', { n: n }); area.rows = Math.max(5, d.text.split('\n').length + 1); };
    area.addEventListener('input', function () { d.text = area.value.slice(0, 6000); api.touch(); upd(); });
    area.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      var s = area.selectionStart;
      area.value = area.value.slice(0, s) + '  ' + area.value.slice(area.selectionEnd);
      area.selectionStart = area.selectionEnd = s + 2;
      area.dispatchEvent(new Event('input'));
    });
    var presets = Object.keys(TREES).map(function (k) { return btn(t(k), 'folder', function () { api.remember(); d.text = TREES[k]; api.touch(); host.textContent = ''; filetreeBlock(b, api, host); }); });
    host.appendChild(area);
    host.appendChild(el('div', { class: 'wk-bar' }, presets.concat([btn(t('w_copy'), 'copy', function () { copyText(d.text, api); }), count])));
    upd();
  }

  /* ---------- الواجهة العامة ---------- */

  function videoBlock(b, api, host) {
    var d = b.data;
    var redraw = function () { host.textContent = ''; videoBlock(b, api, host); };
    var embed = C.videoEmbed(d.url);
    if (!embed) {
      var input = el('input', { type: 'url', placeholder: t('w_videoPh'), dir: 'ltr' });
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var clean = C.cleanData('video', { url: input.value.trim() });
        if (!clean.url) { api.toast(t('w_videoBad')); return; }
        api.remember(); d.url = clean.url; api.touch(); redraw();
      });
      host.appendChild(el('div', { class: 'wk-drop' }, [input]));
      return;
    }
    var frame = el('iframe', { class: 'vid-frame', src: embed, title: 'Video', loading: 'lazy', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin', allow: 'accelerometer; encrypted-media; picture-in-picture; fullscreen' });
    host.appendChild(el('div', { class: 'wk-video-wrap' }, [frame, el('button', { class: 'wk-x', 'aria-label': t('delete'), icon: 'x', size: 14, onclick: function () { api.remember(); d.url = ''; api.touch(); redraw(); } })]));
  }

  /* معادلة LaTeX: تُكتب في الحقل وتظهر النتيجة تحته. */
  function mathBlock(b, api, host) {
    var d = b.data;
    var view = el('div', { class: 'tex-view', dir: 'ltr' });
    var area = el('textarea', { class: 'wk-tree', rows: '2', dir: 'ltr', spellcheck: 'false', placeholder: t('w_mathPh') });
    area.value = d.tex;
    var draw = function () { root.NoonerRender.math(view, d.tex); };
    area.addEventListener('input', function () { d.tex = area.value.slice(0, 2000); api.touch(); draw(); });
    host.appendChild(view);
    host.appendChild(area);
    draw();
  }

  function tabsBlock(b, api, host, at) {
    var d = b.data, i = Math.min(at || 0, d.tabs.length - 1);
    var redraw = function (n) { host.textContent = ''; tabsBlock(b, api, host, n); };
    var bar = el('div', { class: 'wk-tabs' }, d.tabs.map(function (x, k) {
      return el('button', { class: 'wk-tab' + (k === i ? ' on' : ''), text: x.n || '—', onclick: function () { redraw(k); } });
    }));
    if (d.tabs.length < 10) bar.appendChild(btn(t('w_addTab'), 'plus', function () { api.remember(); d.tabs.push({ n: String(d.tabs.length + 1), x: '' }); api.touch(); redraw(d.tabs.length - 1); }));
    var name = el('input', { type: 'text', class: 'wk-tabname', dir: 'auto', 'aria-label': t('w_tabName'), value: d.tabs[i].n });
    name.addEventListener('input', function () { d.tabs[i].n = name.value.slice(0, 60); api.touch(); bar.children[i].textContent = d.tabs[i].n || '—'; });
    var area = el('textarea', { class: 'wk-tabtext', rows: '5', dir: 'auto', 'aria-label': t('w_tabText'), placeholder: t('w_tabText') });
    area.value = d.tabs[i].x;
    area.addEventListener('input', function () { d.tabs[i].x = area.value.slice(0, 8000); api.touch(); });
    host.appendChild(bar);
    var row = el('div', { class: 'wk-bar' }, [name]);
    if (d.tabs.length > 1) row.appendChild(btn(t('delete'), 'trash-2', function () { api.remember(); d.tabs.splice(i, 1); api.touch(); redraw(0); }));
    host.appendChild(row);
    host.appendChild(area);
  }

  var RENDER = { math: mathBlock, tabs: tabsBlock, video: videoBlock, table: tableBlock, database: databaseBlock, image: imageBlock, bookmark: bookmarkBlock, timer: timerBlock, command: commandBlock, filetree: filetreeBlock };

  function render(b, api) {
    var host = el('div', { class: 'wk wk-' + b.type, 'data-bid': b.id, contenteditable: 'false' });
    ['keydown', 'beforeinput', 'input', 'paste', 'click'].forEach(function (name) { host.addEventListener(name, function (e) { e.stopPropagation(); }); });
    RENDER[b.type](b, api, host);
    return host;
  }

  function defaults(type) {
    return C.defaultData(type, {
      name: t('w_name'), status: t('w_status'), priority: t('w_priority'), due: t('w_due'),
      statuses: [t('w_s1'), t('w_s2'), t('w_s3')], priorities: [t('w_p1'), t('w_p2'), t('w_p3')]
    });
  }

  root.NoonerBlocks = { render: render, defaults: defaults, modal: modal, compressImage: compressImage, pickImage: pickImage, el: el, btn: btn };
})(window);
