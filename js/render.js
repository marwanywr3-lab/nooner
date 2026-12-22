/* عرض للقراءة فقط: وضع القراءة، الشرائح، والصفحات المنشورة تستعمل كلها هذا الملف.
   المحتوى المنشور يأتي من الشبكة، لذلك كل نص يُنظَّف هنا وكل بيانات كتلة تمر على Core.cleanData. */
(function (root) {
  'use strict';
  var C = root.Core;
  var t = function (k, v) { return root.I18n.t(k, v); };
  var KEEP = { B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', DEL: 's', CODE: 'code', A: 'a', BR: 'br' };

  function el(tag, cls, kids) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (tag === 'button') n.type = 'button';
    [].concat(kids === undefined || kids === null ? [] : kids).forEach(function (k) { n.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
    return n;
  }
  function button(label, icon, run, cls) {
    var b = el('button', 'rd-btn ' + (cls || ''));
    if (icon) b.appendChild(root.Icons.icon(icon, 16));
    if (label) b.appendChild(el('span', '', label));
    b.addEventListener('click', run);
    return b;
  }

  /* نص عادي مع تحويل [[صفحة]] إلى رابط داخلي و#وسم إلى شارة. */
  function linkText(text, out, ctx) {
    var re = /\[\[([^\[\]\n]{1,200})\]\]|(^|[\s(])(#[\p{L}\p{N}_-]{1,40})/gu, last = 0, m;
    while ((m = re.exec(text))) {
      out.appendChild(document.createTextNode(text.slice(last, m.index) + (m[2] || '')));
      last = re.lastIndex;
      if (m[3]) { out.appendChild(el('span', 'rd-tag', m[3])); continue; }
      var parts = m[1].split('|'), name = parts[0].split('#')[0].trim();
      var shown = (parts[1] || parts[0]).trim(), open = ctx.link && ctx.link(name);
      if (open) { var b = el('button', 'rd-link', shown); b.addEventListener('click', open); out.appendChild(b); }
      else out.appendChild(el('span', '', shown));
    }
    out.appendChild(document.createTextNode(text.slice(last)));
  }

  function inline(html, out, ctx) {
    var source = new DOMParser().parseFromString('<body>' + (typeof html === 'string' ? html : ''), 'text/html').body;
    (function walk(from, to, plain) {
      from.childNodes.forEach(function (node) {
        if (node.nodeType === 3) { if (plain) to.appendChild(document.createTextNode(node.nodeValue)); else linkText(node.nodeValue, to, ctx); return; }
        if (node.nodeType !== 1 || /^(SCRIPT|STYLE|TEMPLATE|IFRAME|OBJECT|SVG|MATH)$/i.test(node.nodeName)) return;
        var tag = KEEP[node.nodeName], href = node.getAttribute('href') || '';
        if (tag === 'a' && !/^(https?:|mailto:)/i.test(href)) tag = null;
        if (!tag) { walk(node, to, plain); return; }
        var n = el(tag);
        if (tag === 'a') { n.href = href; n.target = '_blank'; n.rel = 'noopener noreferrer'; }
        to.appendChild(n);
        walk(node, n, plain || tag === 'a' || tag === 'code');
      });
    })(source, out, false);
    return out;
  }

  /* ---------- المعادلات: المكتبة تُحمّل عند أول معادلة فقط ---------- */

  var katexReady = null;
  function math(node, tex) {
    node.textContent = tex;
    if (!tex.trim()) return;
    node.dataset.tex = tex;
    katexReady = katexReady || new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = 'vendor/katex.min.js?v=1'; s.onload = ok;
      s.onerror = function () { katexReady = null; s.remove(); bad(); };
      document.head.appendChild(s);
    });
    katexReady.then(function () {
      if (node.dataset.tex === tex) root.katex.render(tex, node, { displayMode: true, output: 'mathml', throwOnError: false, trust: false, maxExpand: 200, maxSize: 20 });
    }, function () {});
  }

  function table(rows, head) {
    var tb = el('table', 'wtable');
    rows.forEach(function (r, i) {
      tb.appendChild(el('tr', '', r.map(function (v) { var c = el(head && i === 0 ? 'th' : 'td', '', el('div', 'wcell', String(v))); c.firstChild.dir = 'auto'; return c; })));
    });
    return el('div', 'wtable-scroll', tb);
  }

  function copyButton(text) {
    var b = button(t('kn_copy'), 'copy', function () {
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { b.lastChild.textContent = t('kn_copied'); setTimeout(function () { b.lastChild.textContent = t('kn_copy'); }, 1500); }, function () {});
    }, 'rd-copy');
    return b;
  }
  function code(text) { var pre = el('pre', 'rd-code', el('code', '', text)); pre.dir = 'ltr'; return el('div', 'rd-codebox', [pre, copyButton(text)]); }

  function data(b) {
    var d = C.cleanData(b.type, b.data), n;
    if (b.type === 'table') return table(d.rows.map(function (r) { return r.map(function (v) { if (v.charAt(0) !== '=') return v; var x = C.evalFormula(d.rows, v); return isNaN(x) ? '#ERR' : String(x); }); }), d.h);
    if (b.type === 'database') return table([d.cols.map(function (c) { return c.n; })].concat(d.rows.map(function (r) { return d.cols.map(function (c) { var v = r.c[c.id]; return v === true ? '✓' : v || ''; }); })), true);
    if (b.type === 'image') {
      if (!d.src) return null;
      n = el('img'); n.src = d.src; n.alt = d.cap; n.loading = 'lazy'; n.style.width = d.w + '%';
      return el('figure', 'rd-img', d.cap ? [n, el('figcaption', '', d.cap)] : [n]);
    }
    if (b.type === 'bookmark') {
      if (!d.url) return null;
      n = el('a', 'rd-bm', [el('strong', '', d.title || d.url), el('small', '', d.url)]); n.href = d.url; n.target = '_blank'; n.rel = 'noopener noreferrer';
      return n;
    }
    if (b.type === 'video') {
      if (!C.videoEmbed(d.url)) return null;
      n = el('iframe', 'vid-frame'); n.src = C.videoEmbed(d.url); n.title = t('k_video'); n.loading = 'lazy'; n.referrerPolicy = 'strict-origin-when-cross-origin'; n.allow = 'encrypted-media; picture-in-picture; fullscreen'; n.allowFullscreen = true;
      return el('div', 'wk-video-wrap', n);
    }
    if (b.type === 'math') { n = el('div', 'tex-view'); n.dir = 'ltr'; math(n, d.tex); return n; }
    if (b.type === 'command') return code(d.lines.map(function (l) { return l.c; }).join('\n'));
    if (b.type === 'filetree') return code(d.text);
    if (b.type === 'tabs') {
      var bar = el('div', 'wk-tabs'), body = el('div', 'rd-tabtext'), show = function (i) {
        body.textContent = d.tabs[i].x;
        Array.prototype.forEach.call(bar.children, function (x, k) { x.classList.toggle('on', k === i); });
      };
      body.dir = 'auto';
      d.tabs.forEach(function (x, i) { var b2 = el('button', 'wk-tab', x.n || '—'); b2.addEventListener('click', function () { show(i); }); bar.appendChild(b2); });
      show(0);
      return el('div', 'rd-tabs', [bar, body]);
    }
    return null;
  }

  /* ctx.link(name) يرجع دالة فتح أو null، وctx.page(pageId) يرجع {title, open} أو null. */
  function block(b, i, all, ctx) {
    var n, pad = Math.min(C.MAX_INDENT, Math.max(0, parseInt(b.indent, 10) || 0));
    if (C.DATA_TYPES.indexOf(b.type) >= 0) n = data(b);
    else if (b.type === 'divider') n = el('hr');
    else if (b.type === 'code') n = code(C.textOf(b.html));
    else if (b.type === 'page') {
      var p = ctx.page && ctx.page(b.pageId);
      n = p ? button(p.title, 'file-text', p.open, 'rd-sub') : null;
    } else {
      var tag = { h1: 'h2', h2: 'h3', h3: 'h4', quote: 'blockquote' }[b.type] || 'div';
      var body = inline(b.html, el(tag, 'rd-text'), ctx);
      body.dir = 'auto';
      if (!body.textContent.trim()) return null;
      n = body;
      var mark = b.type === 'bullet' || b.type === 'toggle' ? '•' : b.type === 'number' ? C.listNumber(all, i) + '.' : b.type === 'todo' ? (b.checked ? '☑' : '☐') : '';
      if (mark) n = el('div', 'rd-item', [el('span', 'rd-mark', mark), body]);
      if (b.type === 'callout') n = el('div', 'rd-callout', [root.Icons.icon('lightbulb', 18), body]);
    }
    if (!n) return null;
    if (/^h[123]$/.test(b.type)) n.classList.add('rd-' + b.type);
    if (C.COLORS.indexOf(b.color) > 0) n.classList.add('c-' + b.color);
    if (pad) n.style.marginInlineStart = pad * 24 + 'px';
    return n;
  }
  function blocks(list, ctx, out) {
    list = list.filter(function (b) { return b && typeof b === 'object'; });
    list.forEach(function (b, i) { var n = block(b, i, list, ctx || {}); if (n) out.appendChild(n); });
    return out;
  }

  /* ---------- القارئ: فهرس ودروس وسابق/تالي ---------- */

  /* opts: {pages, start, isDone(page), setDone(page, value), link(name), exit, footer} */
  function reader(opts) {
    var at = Math.max(0, opts.start || 0), rootEl = el('div', 'rd');
    var pages = opts.pages, name = function (p) { return p.title || t('untitled'); };
    var go = function (i) { at = i; draw(); };
    var ctx = {
      page: function (id) { var i = pages.findIndex(function (p) { return p.id === id; }); return i < 0 ? null : { title: name(pages[i]), open: function () { go(i); } }; },
      link: function (title) {
        var i = pages.findIndex(function (p) { return String(p.title).trim().toLowerCase() === title.toLowerCase(); });
        return i >= 0 ? function () { go(i); } : opts.link ? opts.link(title) : null;
      }
    };
    function draw() {
      var page = pages[at], main = el('main', 'rd-main'), art = el('article', 'rd-page'), side = el('aside', 'rd-side');
      rootEl.textContent = '';
      var h = el('h1', '', name(page)); h.dir = 'auto';
      art.appendChild(h);
      if (page.props && page.props.length) art.appendChild(el('dl', 'rd-props', page.props.reduce(function (a, p) { return a.concat([el('dt', '', String(p.k)), el('dd', '', String(p.v))]); }, [])));
      blocks(page.blocks, ctx, art);

      if (opts.exit) side.appendChild(button(t('kn_exit'), 'x', opts.exit));
      side.appendChild(button(t('kn_present'), 'presentation', function () { present(page, ctx); }));
      if (pages.length > 1) {
        side.appendChild(el('h2', '', t('kn_lessons')));
        var n = pages.filter(opts.isDone).length, bar = el('progress'); bar.max = pages.length; bar.value = n;
        side.appendChild(el('small', '', t('kn_progress', { a: n, b: pages.length }))); side.appendChild(bar);
        pages.forEach(function (p, i) { var b = button(name(p), opts.isDone(p) ? 'circle-check' : 'circle', function () { go(i); }, i === at ? 'on' : ''); if (i === at) b.setAttribute('aria-current', 'page'); side.appendChild(b); });
      }
      var heads = art.querySelectorAll('.rd-h1, .rd-h2, .rd-h3');
      if (heads.length) {
        side.appendChild(el('h2', '', t('kn_toc')));
        heads.forEach(function (x) { side.appendChild(button(x.textContent, '', function () { x.scrollIntoView({ behavior: 'smooth' }); }, x.classList.contains('rd-h3') ? 'deep' : '')); });
      }
      var nav = el('nav', 'rd-nav');
      if (pages.length > 1) {
        if (at > 0) nav.appendChild(button(t('kn_prev') + ': ' + name(pages[at - 1]), '', function () { go(at - 1); }));
        nav.appendChild(button(t(opts.isDone(page) ? 'kn_undone' : 'kn_done'), opts.isDone(page) ? 'circle-check' : 'circle', function () { var top = rootEl.querySelector('.rd-main').scrollTop; opts.setDone(page, !opts.isDone(page)); draw(); rootEl.querySelector('.rd-main').scrollTop = top; }));
        if (at < pages.length - 1) nav.appendChild(button(t('kn_next') + ': ' + name(pages[at + 1]), '', function () { go(at + 1); }, 'primary'));
      }
      art.appendChild(nav);
      if (opts.footer) art.appendChild(opts.footer());
      main.appendChild(art);
      rootEl.appendChild(side); rootEl.appendChild(main);
      if (opts.onPage) opts.onPage(page);
    }
    draw();
    return { node: rootEl, current: function () { return pages[at]; } };
  }

  /* ---------- الشرائح: كل عنوان 1 أو 2 يبدأ شريحة ---------- */

  function present(page, ctx) {
    var slides = [{ title: page.title || t('untitled'), list: [], first: true }];
    page.blocks.forEach(function (b) {
      if (b.type === 'h1' || b.type === 'h2') slides.push({ title: C.textOf(b.html), list: [] });
      else slides[slides.length - 1].list.push(b);
    });
    var at = 0, back = document.activeElement, box = el('div', 'sl'), stage = el('div', 'sl-stage'), count = el('span', 'sl-count');
    /* داخل الشرائح لا ننتقل بين الصفحات، فتظهر الروابط كنص. */
    var draw = function () {
      var s = slides[at]; stage.textContent = '';
      var h = el(s.first ? 'h1' : 'h2', '', s.title); h.dir = 'auto';
      var inner = el('div', 'sl-slide' + (s.first ? ' first' : ''), h);
      blocks(s.list, {}, inner); stage.appendChild(inner); stage.scrollTop = 0;
      count.textContent = (at + 1) + ' / ' + slides.length;
      prev.disabled = at === 0; next.disabled = at === slides.length - 1;
    };
    var move = function (d) { at = Math.min(slides.length - 1, Math.max(0, at + d)); draw(); };
    var close = function () { document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen(); box.remove(); if (back && back.focus) back.focus(); };
    var key = function (e) {
      var rtl = document.documentElement.dir === 'rtl', d = { PageDown: 1, ArrowDown: 1, PageUp: -1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
      if (e.key === ' ' && !e.target.closest('button')) d = 1;
      if (e.code === 'KeyL' && !e.ctrlKey && !e.metaKey) { e.preventDefault(); e.stopPropagation(); pen.click(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (d) { e.preventDefault(); e.stopPropagation(); move(d); }
    };
    var prev = button(t('kn_prev'), '', function () { move(-1); }), next = button(t('kn_next'), '', function () { move(1); }, 'primary');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', t('kn_present'));
    var laser = false, pen = button(t('w_toolLaser'), 'laser', function () { laser = !laser; pen.classList.toggle('on', laser); pen.setAttribute('aria-pressed', String(laser)); stage.classList.toggle('pen', laser); });
    pen.title = 'L'; pen.setAttribute('aria-pressed', 'false');
    root.NoonerLaser.attach(stage, function () { return laser; });
    box.appendChild(stage);
    box.appendChild(el('div', 'sl-bar', [button(t('kn_exit'), 'x', close), pen, count, prev, next]));
    document.addEventListener('keydown', key, true);
    document.body.appendChild(box);
    if (box.requestFullscreen) box.requestFullscreen().catch(function () {});
    draw(); next.focus();
  }

  root.NoonerRender = { blocks: blocks, reader: reader, present: present, math: math, el: el, button: button };
})(window);
