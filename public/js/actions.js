/* أفعال LINA على الصفحات. النموذج يقترح أفعالًا من قائمة ثابتة، وهذا الملف يتحقق منها وينفذها.
   لا يوجد فعل حذف لصفحة، وكل تغيير له نسخة سابقة للتراجع. بلا DOM كي يُختبر في node. */
(function (root) {
  'use strict';
  var C = typeof module !== 'undefined' && module.exports ? require('./core.js') : root.Core;
  var MAX_MD = 60000;

  function line(b) {
    if (b.type === 'database') {
      var d = b.data;
      return '(database) columns: ' + d.cols.map(function (c) { return c.n + ' [' + c.t + (c.o ? ': ' + c.o.join(', ') : '') + ']'; }).join('; ') +
        d.rows.map(function (r, i) { return '\n  row ' + (i + 1) + ': ' + d.cols.map(function (c) { var v = r.c[c.id]; return c.n + '=' + (v === undefined ? '' : v); }).join('; '); }).join('');
    }
    if (b.type === 'page') return '(subpage link)';
    if (b.type === 'image' || b.type === 'timer') return '(' + b.type + ') ' + C.blockText(b);
    return C.blocksToMarkdown([b], function () { return ''; }, '').trim();
  }

  /* يبني سياق الصفحات بأرقام للكتل، ويحفظ ما رآه النموذج فعلًا كي لا يعدّل ما لم يره. */
  function context(state, budget) {
    var view = { pages: {} }, out = [], total = 0;
    var pages = state.order.map(function (id) { return state.pages[id]; }).filter(function (p) { return C.isLive(state, p.id) && !p.lock; }); /* المقفلة لا تُرسل أبدًا */
    pages.sort(function (a, b) { return (b.id === state.currentId) - (a.id === state.currentId) || (b.updatedAt || 0) - (a.updatedAt || 0); });
    pages.forEach(function (p) {
      var head = '## ' + (p.title || 'بدون عنوان') + ' (page_id: ' + p.id + (p.parentId ? ', parent_id: ' + p.parentId : '') + ')' + (p.id === state.currentId ? ' [الصفحة المفتوحة الآن]' : '') + (p.board ? ' [لوح، للقراءة فقط]' : p.book ? ' [دفتر أو PDF، محتواه لا يصلك]' : '');
      if (total + head.length > budget) return;
      var seen = { blocks: [], full: true }, lines = [head], size = head.length;
      if (p.board || p.book) {
        var text = C.pageText(p).slice(0, Math.max(0, budget - total - size));
        lines.push(text); size += text.length; seen.full = false;
      } else {
        p.blocks.every(function (b) {
          var s = '[' + (seen.blocks.length + 1) + '] ' + line(b);
          if (total + size + s.length + 1 > budget) { seen.full = false; return false; }
          seen.blocks.push(b.id); lines.push(s); size += s.length + 1;
          return true;
        });
      }
      total += size + 2;
      view.pages[p.id] = seen;
      out.push(lines.join('\n'));
    });
    view.text = '# الصفحات\n' + out.join('\n\n');
    return view;
  }

  /* يرجع {done: [{id, title, kind}], failed: عدد, undo: لقطات}. view هو ما أُرسل للنموذج. */
  function apply(state, view, actions, clean) {
    var done = [], failed = 0, undo = { pages: {}, stamps: {} }, keys = {}, now = Date.now();
    var parse = function (md) {
      return C.markdownToBlocks(String(md || '').slice(0, MAX_MD)).map(function (b) { b.html = clean ? clean(b.html, b.type) : b.html; return b; });
    };
    var keep = function (id) { if (!(id in undo.pages)) undo.pages[id] = state.pages[id] ? JSON.stringify(state.pages[id]) : null; };
    var page = function (id) {
      var p = view.pages[id] && Object.prototype.hasOwnProperty.call(view.pages, id) ? state.pages[id] : null;
      return p && !p.board && !p.book && !p.lock && C.isLive(state, id) ? p : null;
    };
    var blockAt = function (p, n) {
      var id = view.pages[p.id].blocks[Number(n) - 1];
      return id ? p.blocks.findIndex(function (b) { return b.id === id; }) : -1;
    };
    var run = {
      create_page: function (a) {
        var title = String(a.title || '').trim().slice(0, 300);
        if (!title) return null;
        var parent = null;
        if (a.parent_id) { parent = keys[a.parent_id] ? state.pages[keys[a.parent_id]] : page(a.parent_id); if (!parent) return null; }
        if (parent) keep(parent.id);
        var p = C.createPage(state, parent ? parent.id : null, { title: title, icon: 'file-text', blocks: parse(a.markdown) });
        undo.pages[p.id] = null;
        if (parent) { parent.blocks.push(C.newBlock('page', { pageId: p.id })); parent.updatedAt = now; }
        if (typeof a.key === 'string' && a.key) keys[a.key] = p.id;
        return [p, 'created'];
      },
      append_to_page: function (a) {
        var p = page(a.page_id), blocks = parse(a.markdown);
        if (!p || !blocks.length) return null;
        keep(p.id);
        var last = p.blocks[p.blocks.length - 1];
        if (last && last.type === 'text' && !C.blockText(last).trim()) p.blocks.pop();
        p.blocks = p.blocks.concat(blocks);
        return [p, 'edited'];
      },
      edit_block: function (a) {
        var p = page(a.page_id), i = p ? blockAt(p, a.block) : -1;
        if (i < 0 || typeof a.markdown !== 'string') return null;
        var old = p.blocks[i];
        /* الصور والقواعد والصفحات الفرعية لا يمكن التعبير عنها كنص، فلا تُستبدل. */
        if (old.type === 'page' || (old.data && ['table', 'math'].indexOf(old.type) < 0)) return null;
        keep(p.id);
        var blocks = parse(a.markdown);
        blocks.forEach(function (b) { b.indent = Math.min(C.MAX_INDENT, b.indent + (old.indent || 0)); });
        if (blocks.length) { blocks[0].id = old.id; blocks[0].color = old.color; }
        p.blocks.splice.apply(p.blocks, [i, 1].concat(blocks));
        if (!p.blocks.length) p.blocks.push(C.newBlock('text'));
        return [p, 'edited'];
      },
      rewrite_page: function (a) {
        var p = page(a.page_id), blocks = parse(a.markdown);
        /* لا نعيد كتابة صفحة لم يرَ النموذج نهايتها. */
        if (!p || !blocks.length || !view.pages[p.id].full) return null;
        keep(p.id);
        p.blocks = blocks.concat(p.blocks.filter(function (b) { return b.type === 'page' || (b.data && ['table', 'math'].indexOf(b.type) < 0); }));
        return [p, 'edited'];
      },
      rename_page: function (a) {
        var p = page(a.page_id), title = String(a.title || '').trim().slice(0, 300);
        if (!p || !title) return null;
        keep(p.id);
        p.title = title;
        return [p, 'edited'];
      },
      set_database_row: function (a) {
        var p = page(a.page_id), i = p ? blockAt(p, a.block) : -1, b = i < 0 ? null : p.blocks[i];
        if (!b || b.type !== 'database' || !Array.isArray(a.values)) return null;
        var d = b.data, row = a.row ? d.rows[Number(a.row) - 1] : { id: C.uid(), c: {} }, cells = {}, ok = false;
        if (!row) return null;
        a.values.forEach(function (x) {
          var col = d.cols.filter(function (c) { return x && c.n.trim().toLowerCase() === String(x.column).trim().toLowerCase(); })[0], v = x ? String(x.value === undefined ? '' : x.value).trim() : '';
          if (!col) return;
          if (v === '') { cells[col.id] = undefined; ok = true; return; }
          if (col.t === 'check') v = /^(true|yes|1|نعم)$/i.test(v);
          if (col.t === 'select') { v = (col.o || []).filter(function (o) { return o.toLowerCase() === v.toLowerCase(); })[0]; if (!v) return; }
          if (col.t === 'number' && isNaN(Number(v))) return;
          if (col.t === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
          cells[col.id] = v; ok = true;
        });
        if (!ok) return null;
        keep(p.id);
        if (!a.row) d.rows.push(row);
        Object.keys(cells).forEach(function (k) { if (cells[k] === undefined || cells[k] === false) delete row.c[k]; else row.c[k] = cells[k]; });
        b.data = C.cleanData('database', d);
        return [p, 'edited'];
      }
    };
    (Array.isArray(actions) ? actions : []).slice(0, 40).forEach(function (x) {
      var hit = x && Object.prototype.hasOwnProperty.call(run, x.name) && x.args && typeof x.args === 'object' ? run[x.name](x.args) : null;
      if (!hit) { failed++; return; }
      hit[0].updatedAt = now;
      var old = done.filter(function (d) { return d.id === hit[0].id; })[0];
      if (old) old.title = hit[0].title; else done.push({ id: hit[0].id, title: hit[0].title, kind: hit[1] });
    });
    Object.keys(undo.pages).forEach(function (id) { undo.stamps[id] = state.pages[id].updatedAt; });
    return { done: done, failed: failed, undo: undo };
  }

  function changedSince(state, undo) {
    return Object.keys(undo.pages).some(function (id) { return state.pages[id] && state.pages[id].updatedAt !== undo.stamps[id]; });
  }

  /* الصفحة التي أُنشئت تذهب للمهملات، والمعدّلة ترجع لنسختها السابقة. */
  function revert(state, undo) {
    var now = Date.now();
    Object.keys(undo.pages).forEach(function (id) {
      if (!state.pages[id]) return;
      if (undo.pages[id] === null) C.trashPage(state, id);
      else state.pages[id] = JSON.parse(undo.pages[id]);
      state.pages[id].updatedAt = now;
    });
  }

  var api = { context: context, apply: apply, revert: revert, changedSince: changedSince };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NoonerActions = api;
})(typeof window !== 'undefined' ? window : globalThis);
