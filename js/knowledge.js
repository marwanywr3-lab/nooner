/* شبكة المعرفة والشروحات: روابط [[ ]]، الروابط العكسية، الوسوم، الخريطة، ملاحظة اليوم،
   الأوامر، استيراد Markdown، وضع القراءة، والنشر العام. */
(function () {
  'use strict';
  var N = window.Nooner, C = window.Core, R = window.NoonerRender, B = window.NoonerBlocks, el = B.el;
  var t = function (k, v) { return window.I18n.t(k, v); };
  var blocksEl = document.getElementById('blocks');
  function row(page, small, run) {
    return el('button', { icon: N.iconOf(page), onclick: run || function () { N.closeDialog(); N.openPage(page.id); } }, [el('span', { class: 'label', dir: 'auto', text: N.titleOf(page) })].concat(small ? [el('small', { dir: 'auto', text: small })] : []));
  }

  /* ---------- خصائص الصفحة ---------- */

  var propsEl = el('div', { id: 'props' });
  document.getElementById('title').after(propsEl);
  function drawProps(page, focusLast) {
    propsEl.textContent = '';
    (page.props || []).forEach(function (p) {
      var field = function (k, ph) {
        var i = el('input', { type: 'text', dir: 'auto', placeholder: ph, 'aria-label': ph, maxlength: k === 'k' ? '60' : '300' });
        i.value = p[k];
        i.addEventListener('input', function () { p[k] = i.value; N.touch(); });
        return i;
      };
      propsEl.appendChild(el('div', { class: 'prop' }, [field('k', t('kn_propKey')), field('v', t('kn_propVal')), el('button', { class: 'wk-x', icon: 'x', size: 14, 'aria-label': t('delete'), onclick: function () {
        page.props = page.props.filter(function (x) { return x !== p; });
        if (!page.props.length) delete page.props;
        N.touch(); drawProps(page);
      } })]));
    });
    if ((page.props || []).length < 20) propsEl.appendChild(el('button', { class: 'prop-add', icon: 'plus', size: 14, onclick: function () { page.props = (page.props || []).concat([{ k: '', v: '' }]); N.touch(); drawProps(page, true); } }, [el('span', { text: t('kn_addProp') })]));
    if (focusLast) propsEl.querySelector('.prop:nth-last-child(2) input').focus();
  }

  /* ---------- اللوحة الجانبية: المحتويات والروابط والوسوم ---------- */

  var side = document.getElementById('rightbar'), PANE = 'nooner.pane.v1', pane = 'outline';
  var panel = el('section', { id: 'links' }), outline = el('section', { id: 'outline', class: 'list' }), tagPane = el('section', { id: 'tagPane', class: 'list' });
  var paneTabs = el('div', { class: 'pane-tabs', role: 'tablist' });
  [paneTabs, outline, panel, tagPane].forEach(function (n) { side.appendChild(n); });
  function drawPane() {
    paneTabs.textContent = '';
    [['outline', 'list', 'kn_toc'], ['links', 'link', 'ob_links'], ['tags', 'tag', 'kn_tags']].forEach(function (x) {
      paneTabs.appendChild(el('button', { class: 'icon' + (pane === x[0] ? ' on' : ''), role: 'tab', 'aria-selected': String(pane === x[0]), icon: x[1], title: t(x[2]), 'aria-label': t(x[2]), onclick: function () { pane = x[0]; drawPane(); } }));
    });
    outline.hidden = pane !== 'outline'; panel.hidden = pane !== 'links'; tagPane.hidden = pane !== 'tags';
    if (pane === 'tags') tagList(tagPane);
  }
  /* الاختيار محفوظ على الجهاز. في الشاشات الصغيرة تبدأ مغلقة دائمًا وتفتح فوق الصفحة. */
  var small = matchMedia('(max-width: 1100px)');
  function showSide(on, keep) {
    side.hidden = !on;
    document.getElementById('rightBtn').setAttribute('aria-expanded', String(on));
    if (keep && !small.matches) try { localStorage.setItem(PANE, on ? '1' : '0'); } catch (e) { /* ممتلئ */ }
  }
  function saved() { try { return localStorage.getItem(PANE) !== '0'; } catch (e) { return true; } }
  document.getElementById('rightBtn').addEventListener('click', function (e) { e.stopPropagation(); showSide(side.hidden, true); });
  document.addEventListener('click', function (e) { if (small.matches && !side.hidden && e.target.isConnected && !side.contains(e.target)) showSide(false); });
  small.addEventListener('change', function () { showSide(!small.matches && saved()); });
  showSide(!small.matches && saved());

  function drawOutline(page) {
    outline.textContent = '';
    page.blocks.forEach(function (b) {
      var m = /^h([123])$/.exec(b.type), text = m && C.blockText(b).trim();
      if (!text) return;
      outline.appendChild(el('button', { class: 'lvl' + m[1], onclick: function () {
        var n = blocksEl.querySelector('[data-id="' + b.id + '"]');
        if (n) n.scrollIntoView({ block: 'start', behavior: 'smooth' });
        if (small.matches) showSide(false);
      } }, [el('span', { class: 'label', dir: 'auto', text: text })]));
    });
    if (!outline.children.length) outline.appendChild(el('p', { class: 'muted', text: t('ob_noHeads') }));
  }
  var typing = null;
  blocksEl.addEventListener('input', function () { clearTimeout(typing); typing = setTimeout(function () { drawOutline(N.current()); }, 400); });
  function drawLinks(page) {
    var s = N.state();
    panel.textContent = '';
    var part = function (title, rows) { if (rows.length) panel.appendChild(el('div', { class: 'list' }, [el('h2', { text: title })].concat(rows))); };
    var back = C.backlinks(s, page.id);
    document.getElementById('linkCount').textContent = back.length + ' ' + t('ob_backCount');
    part(t('kn_backlinks'), back.map(function (b) { return row(b.page, b.snippet, function () { N.openPage(b.page.id); }); }));
    part(t('kn_outgoing'), C.linksFrom(s, page.id).filter(function (id) { return !page.blocks.some(function (b) { return b.type === 'page' && b.pageId === id; }); }).map(function (id) { return row(s.pages[id], '', function () { N.openPage(id); }); }));
    part(t('kn_unlinked'), C.unlinkedMentions(s, page.id).slice(0, 20).map(function (p) { return row(p, '', function () { N.openPage(p.id); }); }));
    if (!panel.children.length) panel.appendChild(el('p', { class: 'muted', text: t('ob_noLinks') }));
  }
  blocksEl.addEventListener('focusout', function () { setTimeout(function () { if (!blocksEl.contains(document.activeElement)) drawLinks(N.current()); }, 150); });

  /* ---------- تلوين [[الروابط]] و#الوسوم أثناء الكتابة، بدون تغيير النص نفسه ---------- */

  if (window.CSS && CSS.highlights && window.Highlight) {
    var links = new Highlight(), marks = new Highlight(), queued = false;
    CSS.highlights.set('nooner-link', links); CSS.highlights.set('nooner-tag', marks);
    var paint = function () {
      queued = false;
      links.clear(); marks.clear();
      blocksEl.querySelectorAll('.block:not([data-type="code"]) > .content').forEach(function (n) {
        var walk = document.createTreeWalker(n, NodeFilter.SHOW_TEXT), node;
        while ((node = walk.nextNode())) {
          var re = /\[\[[^\[\]\n]{1,200}\]\]|(?:^|\s)(#[\p{L}\p{N}_/-]*\p{L}[\p{L}\p{N}_/-]*)/gu, m;
          while ((m = re.exec(node.nodeValue))) {
            var r = new Range(), from = m[1] ? re.lastIndex - m[1].length : m.index;
            r.setStart(node, from); r.setEnd(node, re.lastIndex);
            (m[1] ? marks : links).add(r);
          }
        }
      });
    };
    var queue = function () { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    new MutationObserver(queue).observe(blocksEl, { childList: true, subtree: true, characterData: true });
    queue();
  }

  /* ---------- [[ : اقتراح الصفحات أثناء الكتابة ---------- */

  var pop = null;
  function closePop() { if (pop) { pop.node.remove(); pop = null; } }
  function openTitle(name) { var p = C.findByTitle(N.state(), name); if (p) N.openPage(p.id); else N.addPage({ title: name }); }

  function caretText() {
    var sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed || sel.anchorNode.nodeType !== 3) return null;
    return { node: sel.anchorNode, at: sel.anchorOffset, before: sel.anchorNode.nodeValue.slice(0, sel.anchorOffset) };
  }

  blocksEl.addEventListener('input', function (e) {
    closePop();
    var content = e.target.closest && e.target.closest('.content'), c = caretText();
    if (!content || !c || content.parentNode.dataset.type === 'code') return;
    var m = c.before.match(/\[\[([^\[\]\n]{0,80})$/);
    if (!m) return;
    var q = C.fold(m[1].trim()), s = N.state(), start = c.before.length - m[0].length;
    var pick = function (title) {
      var after = c.node.nodeValue.slice(c.at).replace(/^\]\]/, ''), put = '[[' + title.replace(/[\[\]\n]/g, ' ') + ']]';
      closePop();
      content.focus();
      c.node.nodeValue = c.before.slice(0, start) + put + after;
      getSelection().collapse(c.node, start + put.length);
      content.dispatchEvent(new Event('input', { bubbles: true }));
    };
    var pages = s.order.map(function (id) { return s.pages[id]; }).filter(function (p) { return C.isLive(s, p.id) && p.title && p.id !== s.currentId && C.fold(p.title).indexOf(q) >= 0; }).slice(0, 8);
    var items = pages.map(function (p) { return row(p, '', function () { pick(p.title); }); });
    var typed = m[1].trim();
    if (typed && !C.findByTitle(s, typed)) items.push(el('button', { icon: 'plus', onclick: function () { C.createPage(s, null, { title: typed }); pick(typed); N.save(); } }, [el('span', { text: t('kn_create', { t: typed }) })]));
    if (!items.length) return;
    var r = document.createRange(); r.setStart(c.node, start); r.setEnd(c.node, c.at);
    var box = r.getBoundingClientRect(), node = el('div', { class: 'popup list kn-pop' }, items);
    node.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    document.body.appendChild(node);
    node.style.left = Math.max(8, Math.min(innerWidth - node.offsetWidth - 8, box.left)) + 'px';
    node.style.top = (box.bottom + node.offsetHeight + 8 > innerHeight ? Math.max(8, box.top - node.offsetHeight - 6) : box.bottom + 6) + 'px';
    pop = { node: node, items: items, i: 0 };
    items[0].classList.add('active');
  });
  document.addEventListener('keydown', function (e) {
    if (!pop || e.isComposing) return;
    var step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step && ['Enter', 'Tab', 'Escape'].indexOf(e.key) < 0) return;
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { closePop(); return; }
    if (!step) { pop.items[pop.i].click(); return; }
    pop.items[pop.i].classList.remove('active');
    pop.i = (pop.i + step + pop.items.length) % pop.items.length;
    pop.items[pop.i].classList.add('active');
  }, true);
  document.addEventListener('mousedown', function (e) { if (pop && !pop.node.contains(e.target)) closePop(); });
  document.getElementById('page').addEventListener('scroll', closePop);

  /* Ctrl + ضغطة على [[صفحة]] تفتحها. الضغطة العادية تبقى لوضع المؤشر. */
  blocksEl.addEventListener('click', function (e) {
    if (!(e.ctrlKey || e.metaKey) || !e.target.closest('.content') || e.target.closest('a')) return;
    var c = caretText();
    if (!c) return;
    var re = /\[\[([^\[\]\n]{1,200})\]\]/g, m;
    while ((m = re.exec(c.node.nodeValue))) if (m.index <= c.at && c.at <= re.lastIndex) { e.preventDefault(); openTitle(C.wikiLinks(m[0])[0] || m[1]); return; }
  });

  /* ---------- الوسوم والخريطة وملاحظة اليوم ---------- */

  function tags() {
    var list = el('div', { class: 'list' });
    tagList(list);
    N.dialog(t('kn_tags'), [list]);
  }
  function tagList(list) {
    var s = N.state();
    var all = function () {
      list.textContent = '';
      var index = C.tagIndex(s);
      if (!index.length) list.appendChild(el('p', { class: 'muted', text: t('kn_noTags') }));
      index.forEach(function (x) {
        list.appendChild(el('button', { icon: 'tag', onclick: function () {
          list.textContent = '';
          list.appendChild(el('button', { icon: 'undo-2', onclick: all }, [el('strong', { dir: 'auto', text: '#' + x.tag })]));
          x.pages.forEach(function (id) { list.appendChild(row(s.pages[id])); });
        } }, [el('span', { class: 'label', dir: 'auto', text: '#' + x.tag }), el('small', { text: String(x.pages.length) })]));
      });
    };
    all();
  }

  function graph() {
    var g = C.graph(N.state()), W = 900, H = 560, nodes = g.nodes.slice(0, 400), by = {}, me = N.state().currentId;
    nodes.forEach(function (n, i) { var a = i * 2.4, r = 14 * Math.sqrt(i + 1); n.x = W / 2 + Math.cos(a) * r; n.y = H / 2 + Math.sin(a) * r; n.deg = 0; by[n.id] = n; });
    var edges = g.edges.filter(function (e) { return by[e[0]] && by[e[1]]; }).map(function (e) { by[e[0]].deg++; by[e[1]].deg++; return [by[e[0]], by[e[1]]]; });
    var rounds = nodes.length > 200 ? 80 : 220;
    for (var k = 0; k < rounds; k++) {
      var heat = 12 * (1 - k / rounds);
      nodes.forEach(function (n) { n.fx = (W / 2 - n.x) * 0.02; n.fy = (H / 2 - n.y) * 0.035; });
      for (var i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
        var a = nodes[i], b = nodes[j], dx = a.x - b.x || 0.1, dy = a.y - b.y || 0.1, f = 2600 / (dx * dx + dy * dy + 20);
        a.fx += dx * f / 10; a.fy += dy * f / 10; b.fx -= dx * f / 10; b.fy -= dy * f / 10;
      }
      edges.forEach(function (e) { var dx = e[1].x - e[0].x, dy = e[1].y - e[0].y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - 95) * 0.05; e[0].fx += dx / d * f; e[0].fy += dy / d * f; e[1].fx -= dx / d * f; e[1].fy -= dy / d * f; });
      nodes.forEach(function (n) { var l = Math.sqrt(n.fx * n.fx + n.fy * n.fy) || 1, m = Math.min(l, heat); n.x = Math.min(W - 50, Math.max(50, n.x + n.fx / l * m)); n.y = Math.min(H - 28, Math.max(18, n.y + n.fy / l * m)); });
    }
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    var make = function (tag, attrs, parent) { var n = document.createElementNS(NS, tag); Object.keys(attrs).forEach(function (a) { n.setAttribute(a, attrs[a]); }); parent.appendChild(n); return n; };
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('class', 'kn-graph');
    edges.forEach(function (e) { make('line', { x1: e[0].x, y1: e[0].y, x2: e[1].x, y2: e[1].y }, svg); });
    nodes.forEach(function (n) {
      var title = n.title || t('untitled'), open = function () { modal.close(); N.openPage(n.id); };
      var group = make('g', { tabindex: '0', role: 'link', 'aria-label': title, class: n.id === me ? 'me' : '' }, svg), r = 6 + Math.min(10, n.deg * 1.5);
      make('circle', { cx: n.x, cy: n.y, r: r }, group);
      make('text', { x: n.x, y: n.y + r + 13, 'text-anchor': 'middle' }, group).textContent = title.length > 22 ? title.slice(0, 21) + '…' : title;
      group.addEventListener('click', open);
      group.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(); });
    });
    var modal = B.modal(t('kn_graph'), [el('p', { class: 'muted', text: t('kn_graphHint') }), svg]);
    modal.box.classList.add('wide');
  }

  function daily() {
    var name = C.dayTitle(), p = C.findByTitle(N.state(), name);
    if (p) N.openPage(p.id);
    else N.addPage({ title: name, icon: 'calendar', blocks: [C.newBlock('todo'), C.newBlock('text')] });
  }

  /* ---------- استيراد وتصدير Markdown ---------- */

  var file = el('input', { type: 'file', accept: '.md,.markdown,.txt,text/markdown', multiple: '', hidden: '' });
  document.body.appendChild(file);
  file.addEventListener('change', function () {
    var files = Array.prototype.slice.call(file.files);
    file.value = '';
    Promise.all(files.map(function (f) { return f.text().then(function (text) { return { name: f.name, text: text }; }); })).then(function (list) {
      var s = N.state(), last = null;
      list.forEach(function (f) {
        var text = f.text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), props = [];
        /* ترويسة Obsidian: كل سطر key: value يصير خاصية، والوسوم تصير #وسم. */
        text = text.replace(/^---\n([\s\S]*?)\n---(?:\n|$)/, function (all, head) {
          var key = null;
          head.split('\n').forEach(function (line) {
            var m = line.match(/^([^\s:#-][^:]*):\s*(.*)$/), item = line.match(/^\s*-\s+(.+)$/);
            if (m) { key = { k: m[1].trim().slice(0, 60), v: m[2].replace(/^\[|\]$|"/g, '').trim() }; props.push(key); } else if (item && key) key.v += (key.v ? ', ' : '') + item[1].trim();
          });
          return '';
        });
        props = props.slice(0, 20).map(function (p) { if (/^tags?$/i.test(p.k)) p.v = p.v.split(/[,\s]+/).filter(Boolean).map(function (x) { return x[0] === '#' ? x : '#' + x; }).join(' '); return { k: p.k, v: p.v.slice(0, 300) }; });
        last = C.createPage(s, null, { title: f.name.replace(/\.[^.]+$/, '').slice(0, 300), blocks: C.markdownToBlocks(text) });
        if (props.length) last.props = props;
      });
      if (last) { N.openPage(last.id); N.toast(t('kn_imported', { n: list.length })); }
    });
  });

  function exportAll() {
    var s = N.state(), titles = function (id) { return s.pages[id] && N.titleOf(s.pages[id]); };
    N.download('nooner.md', s.order.map(function (id) { return s.pages[id]; }).filter(function (p) { return C.isLive(s, p.id); }).map(function (p) {
      return '# ' + N.titleOf(p) + '\n\n' + (p.props || []).map(function (x) { return '- ' + x.k + ': ' + x.v; }).concat('').join('\n') + (p.board ? C.pageText(p) : C.blocksToMarkdown(p.blocks, titles, t('page')));
    }).join('\n\n---\n\n'), 'text/markdown;charset=utf-8');
  }

  /* ---------- وضع القراءة ---------- */

  function read(page) {
    var s = N.state(), pages = C.lessons(s, page.id), back = document.activeElement;
    var exit = function () { document.removeEventListener('keydown', key, true); r.node.remove(); N.openPage(r.current().id); if (back && back.isConnected) back.focus(); };
    var key = function (e) { if (e.key === 'Escape' && !document.querySelector('.sl')) { e.preventDefault(); e.stopPropagation(); exit(); } };
    var r = R.reader({
      pages: pages, start: pages.indexOf(page), exit: exit,
      isDone: function (p) { return p.done === true; },
      setDone: function (p, v) { if (v) p.done = true; else delete p.done; p.updatedAt = Date.now(); N.save(); },
      link: function (name) { var p = C.findByTitle(N.state(), name); return p && !p.board ? function () { document.removeEventListener('keydown', key, true); r.node.remove(); N.openPage(p.id); read(p); } : null; }
    });
    r.node.classList.add('over');
    document.addEventListener('keydown', key, true);
    document.body.appendChild(r.node);
  }

  /* ---------- النشر العام ---------- */

  function link(slug) { return new URL('view.html?p=' + slug, location.href.split('#')[0].split('?')[0]).href; }
  function send(body) {
    var sync = window.NoonerSync;
    return (sync ? sync.token() : Promise.resolve(null)).then(function (token) {
      if (!token) { N.toast(t('kn_pubSign')); return null; }
      return fetch(sync.syncUrl().replace(/\/$/, '') + '/api/publish', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (res) {
        if (res.status === 413) { N.toast(t('kn_pubBig')); return null; }
        if (!res.ok) throw new Error('publish ' + res.status);
        return res.json();
      });
    }).catch(function () { N.toast(t('kn_pubFail')); return null; });
  }
  function mark(page, slug) { if (slug) page.pub = slug; else delete page.pub; page.updatedAt = Date.now(); N.save(); }

  function publish(page) {
    /* تُنشر الصفحة وصفحاتها الفرعية المباشرة، ونعرض أسماءها قبل النشر. */
    var s = N.state(), pages = [page].concat(C.children(s, page.id).filter(function (p) { return !p.board; })).slice(0, 60);
    var go = el('button', { class: 'btn primary', text: t(page.pub ? 'kn_update' : 'kn_publish'), onclick: function () {
      go.disabled = true;
      var body = { lang: s.lang, pages: pages.map(function (p) {
        return { id: p.id, title: p.title, props: p.props || [], blocks: p.blocks.map(function (b) { var o = { type: b.type, html: b.html, indent: b.indent, color: b.color, checked: b.checked, pageId: b.pageId }; if (b.data) o.data = b.data; return o; }) };
      }) };
      if (page.pub) body.slug = page.pub;
      send(body).then(function (res) {
        N.closeDialog();
        if (!res) return;
        mark(N.state().pages[page.id] || page, res.slug);
        N.copy(link(res.slug), t('kn_pubOk'));
      });
    } });
    N.dialog(t('kn_publish'), [el('p', { text: t('kn_pubAsk') }), el('ul', {}, pages.map(function (p) { return el('li', { dir: 'auto', text: N.titleOf(p) }); })), el('p', { class: 'muted', text: t('kn_pubNote') })], [go]);
  }
  function unpublish(page) { send({ slug: page.pub, remove: true }).then(function (res) { if (res) { mark(N.state().pages[page.id] || page, null); N.toast(t('kn_pubOff')); } }); }

  function menu(page) {
    if (page.board) return [];
    var out = [
      { label: t('kn_reading'), icon: 'book-open', run: function () { read(page); } },
      { label: t('kn_present'), icon: 'presentation', run: function () { R.present(page, {}); } },
      { label: t(page.pub ? 'kn_update' : 'kn_publish'), icon: 'globe', run: function () { publish(page); } }
    ];
    if (page.pub) out.push({ label: t('kn_pubLink'), icon: 'link', run: function () { N.copy(link(page.pub), t('linkCopied')); } }, { label: t('kn_unpublish'), icon: 'x', run: function () { unpublish(page); } });
    return out;
  }

  /* ---------- الأوامر Ctrl+P ---------- */

  function palette() {
    var click = function (id) { return function () { document.getElementById(id).click(); }; };
    var all = [
      { label: t('newPage'), icon: 'square-pen', run: click('newPageBtn') }, { label: t('w_newBoard'), icon: 'layout-dashboard', run: click('newBoardBtn') },
      { label: t('kn_quick'), icon: 'search', run: N.search }, { label: t('kn_daily'), icon: 'calendar', run: daily },
      { label: t('kn_graph'), icon: 'network', run: graph }, { label: t('kn_tags'), icon: 'tag', run: tags }
    ].concat(menu(N.current()), [
      { label: t('templates'), icon: 'layout-template', run: N.templates }, { label: t('kn_import'), icon: 'upload', run: function () { file.click(); } },
      { label: t('kn_exportAll'), icon: 'download', run: exportAll }, { label: t('backup'), icon: 'download', run: N.backup },
      { label: t('theme'), icon: 'sun', run: N.toggleTheme }, { label: t(N.isLight() ? 'ob_bold' : 'ob_light'), icon: 'bold', run: N.toggleWeight }, { label: t('otherLanguage'), icon: 'languages', run: N.language }, { label: t('trash'), icon: 'trash-2', run: click('trashBtn') }
    ]);
    var input = el('input', { type: 'search', placeholder: t('kn_palettePh'), 'aria-label': t('kn_palette') }), list = el('div', { class: 'list' }), at = 0, hits = all;
    var run = function (x) { N.closeDialog(); x.run(); };
    var draw = function () {
      list.textContent = '';
      hits.forEach(function (x, i) { list.appendChild(el('button', { class: i === at ? 'active' : '', icon: x.icon, onclick: function () { run(x); } }, [el('span', { text: x.label })])); });
      if (!hits.length) list.appendChild(el('p', { class: 'muted', text: t('noResults') }));
      else list.children[at].scrollIntoView({ block: 'nearest' });
    };
    input.addEventListener('input', function () { var q = C.fold(input.value.trim()); hits = all.filter(function (x) { return C.fold(x.label).indexOf(q) >= 0; }); at = 0; draw(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.max(0, Math.min(hits.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1))); draw(); }
      else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); run(hits[at]); }
    });
    N.dialog(t('kn_palette'), [input, list]);
    draw(); input.focus();
  }

  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || document.querySelector('.rd.over, .sl, .wk-modal')) return;
    if (e.code === 'KeyP') { e.preventDefault(); palette(); }
    else if (e.code === 'KeyO') { e.preventDefault(); N.search(); }
  });
  [['dailyBtn', daily], ['graphBtn', graph], ['tagsBtn', tags], ['cmdBtn', palette], ['readBtn', function () { if (!N.current().board) read(N.current()); }]].forEach(function (x) { document.getElementById(x[0]).addEventListener('click', x[1]); });

  window.NoonerKnow = { menu: menu, afterRender: function (page) { closePop(); if (!page.board) drawProps(page); drawLinks(page); drawOutline(page); drawPane(); } };
  window.NoonerKnow.afterRender(N.current());
})();
