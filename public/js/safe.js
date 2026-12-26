/* حماية المحتوى: سجل نسخ لكل صفحة، وقفل الصفحة بكلمة مرور، والاستبدال في كل الصفحات.
   السجل في IndexedDB على هذا الجهاز فقط. القفل تشفير AES-GCM بمفتاح مشتق من كلمة المرور، ولا تُحفظ الكلمة في أي مكان. */
(function (root) {
  'use strict';
  var N = root.Nooner, C = root.Core, B = root.NoonerBlocks, el = B.el;
  var GAP = 10 * 60000, KEEP = 30, ROUNDS = 600000, HIDE_LOCK = 5 * 60000;
  var T = {
    en: {
      hist: 'Page history', histNone: 'No earlier versions yet. nooner saves one before you start editing, then at most every 10 minutes.', histNote: 'Versions are kept on this device only, up to 30 per page.', restore: 'Restore this version', restored: 'Version restored.', undo: 'Undo', back: 'All versions',
      lock: 'Lock with a password', lockNow: 'Lock now', unlock: 'Unlock', remove: 'Remove the password', locked: 'This page is locked', pass: 'Password', again: 'Repeat the password', wrong: 'Wrong password.', short: 'Use at least 8 characters.', differ: 'The two passwords do not match.', did: 'Page locked.', removed: 'Password removed.',
      warn: 'If you forget this password, nobody can recover the page, not even nooner. The title stays visible, and subpages are not locked. LINA, reminders and My Day skip locked pages.', pub: 'This page is public. Unpublish it before you lock it.', fail: 'This browser cannot lock pages.', working: 'Working...',
      rep: 'Replace in all pages', find: 'Find a word or a #tag', to: 'Replace with', count: '{n} matches in {p} pages', nothing: 'No matches.', go: 'Replace all', gone: 'Replaced {n} in {p} pages.', repNote: 'Locked pages are skipped. Each changed page keeps its earlier version in Page history.', undone: 'Undone.'
    },
    ar: {
      hist: 'سجل النسخ', histNone: 'لا توجد نسخ سابقة بعد. يحفظ nooner نسخة قبل أن تبدأ التعديل، ثم نسخة كل 10 دقائق على الأكثر.', histNote: 'النسخ محفوظة على هذا الجهاز فقط، حتى 30 نسخة لكل صفحة.', restore: 'استرجاع هذه النسخة', restored: 'رجعت النسخة.', undo: 'تراجع', back: 'كل النسخ',
      lock: 'قفل بكلمة مرور', lockNow: 'قفل الآن', unlock: 'فتح', remove: 'إزالة كلمة المرور', locked: 'هذه الصفحة مقفلة', pass: 'كلمة المرور', again: 'أعد كلمة المرور', wrong: 'كلمة المرور غير صحيحة.', short: 'استخدم 8 أحرف على الأقل.', differ: 'الكلمتان غير متطابقتين.', did: 'انقفلت الصفحة.', removed: 'أزيلت كلمة المرور.',
      warn: 'إذا نسيت كلمة المرور فلا أحد يقدر يسترجع الصفحة، ولا حتى nooner. العنوان يبقى ظاهرًا، والصفحات الفرعية لا تُقفل. LINA والتذكيرات و"يومي" تتجاهل الصفحات المقفلة.', pub: 'هذه الصفحة منشورة للعامة. أوقف نشرها قبل القفل.', fail: 'هذا المتصفح لا يقدر يقفل الصفحات.', working: 'لحظة...',
      rep: 'استبدال في كل الصفحات', find: 'ابحث عن كلمة أو #وسم', to: 'استبدلها بـ', count: '{n} نتيجة في {p} صفحة', nothing: 'لا توجد نتائج.', go: 'استبدال الكل', gone: 'تم استبدال {n} في {p} صفحة.', repNote: 'الصفحات المقفلة لا تتأثر. وكل صفحة تتغير تبقى نسختها السابقة في سجل النسخ.', undone: 'تم التراجع.'
    }
  };
  function t(k, v) { return T[root.I18n.lang()][k].replace(/\{(\w+)\}/g, function (m, n) { return v && n in v ? v[n] : m; }); }
  function content(p) { var o = { title: p.title, blocks: p.blocks }; ['props', 'ink', 'board'].forEach(function (k) { if (p[k]) o[k] = p[k]; }); return o; }

  /* ---------- سجل النسخ ---------- */

  var dbp = null, mem = {}, later = null;
  function db() {
    return dbp || (dbp = new Promise(function (resolve, reject) {
      var r = indexedDB.open('nooner-history', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('v', { keyPath: 'id', autoIncrement: true }).createIndex('page', 'page'); };
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    }));
  }
  function versions(page) {
    return db().then(function (d) { return new Promise(function (resolve, reject) { var r = d.transaction('v').objectStore('v').index('page').getAll(page); r.onsuccess = function () { resolve(r.result.reverse()); }; r.onerror = reject; }); });
  }
  var chain = Promise.resolve();
  function put(page, json, at) {
    var o = JSON.parse(json);
    if (!C.pageText(o).trim() && !o.ink) return chain;
    return chain = chain.then(function () { return versions(page); }).then(function (list) {
      if (list[0] && list[0].json === json) return;
      return db().then(function (d) { return new Promise(function (done, fail) {
        var tx = d.transaction('v', 'readwrite'), s = tx.objectStore('v');
        s.add({ page: page, at: at, json: json });
        list.slice(KEEP - 1).forEach(function (x) { s.delete(x.id); });
        tx.oncomplete = done; tx.onerror = fail; tx.onabort = fail;
      }); });
    }).catch(function () { /* التخزين غير متاح أو ممتلئ */ });
  }
  function drop(page) {
    delete mem[page];
    return chain = chain.then(function () { return versions(page); }).then(function (list) {
      if (!list.length) return;
      return db().then(function (d) { return new Promise(function (done) { var tx = d.transaction('v', 'readwrite'), s = tx.objectStore('v'); list.forEach(function (x) { s.delete(x.id); }); tx.oncomplete = done; tx.onerror = done; tx.onabort = done; }); });
    }).catch(function () {});
  }
  /* نسخة فورية قبل تغيير كبير (LINA، استبدال، مزامنة). */
  function keep(p) { if (p && !p.lock && !p.expiresAt) put(p.id, JSON.stringify(content(p)), p.updatedAt || Date.now()); }

  function seen(p) { if (!p.lock && !p.expiresAt) mem[p.id] = { json: JSON.stringify(content(p)), at: (mem[p.id] || {}).at || 0, when: p.updatedAt }; }
  /* عند كل تعديل: إن مضت المدة نحفظ حال الصفحة قبل هذا التعديل. */
  function edited(p) {
    if (p.lock) { reseal(); return; }
    if (p.expiresAt) return;
    var m = mem[p.id], now = Date.now();
    if (m && now - m.at > GAP) { put(p.id, m.json, m.when); m.at = now; }
    clearTimeout(later);
    later = setTimeout(function () { var q = N.state().pages[p.id]; if (q) seen(q); }, 1000);
  }

  function restore(page, json) {
    var p = N.state().pages[page];
    if (!p || p.lock) return;
    keep(p);
    var before = JSON.stringify(content(p));
    fill(p, JSON.parse(json));
    N.toast(t('restored'), t('undo'), function () { var q = N.state().pages[page]; if (q && !q.lock) fill(q, JSON.parse(before)); });
  }
  function fill(p, o) {
    p.title = o.title; p.blocks = o.blocks;
    ['props', 'ink', 'board'].forEach(function (k) { if (o[k]) p[k] = o[k]; else delete p[k]; });
    p.updatedAt = Date.now();
    N.forget(p.id); N.save(); N.render();
  }

  function history(p) {
    var body = el('div', { class: 'hist' }), modal = B.modal(t('hist'), [body]);
    var fmt = new Intl.DateTimeFormat(root.I18n.lang() === 'ar' ? 'ar-u-ca-gregory-nu-latn' : 'en', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    var all = function (list) {
      body.textContent = '';
      if (!list.length) { body.appendChild(el('p', { class: 'muted', text: t('histNone') })); return; }
      var box = el('div', { class: 'list' });
      list.forEach(function (v) {
        var o = JSON.parse(v.json);
        box.appendChild(el('button', { icon: 'history', onclick: function () { one(v, o, list); } }, [el('span', { class: 'label', text: fmt.format(v.at) }), el('small', { dir: 'auto', text: C.pageText(o).replace(/\s+/g, ' ').slice(0, 60) })]));
      });
      body.appendChild(box); body.appendChild(el('p', { class: 'muted', text: t('histNote') }));
    };
    var one = function (v, o, list) {
      body.textContent = '';
      body.appendChild(el('p', { class: 'muted', text: fmt.format(v.at) }));
      body.appendChild(el('div', { class: 'hist-text', dir: 'auto', tabindex: '0', text: (o.title ? o.title + '\n\n' : '') + (o.board ? C.pageText(o) : C.blocksToMarkdown(o.blocks)) }));
      body.appendChild(el('div', { class: 'wk-actions' }, [el('button', { class: 'btn primary', text: t('restore'), onclick: function () { modal.close(); restore(p.id, v.json); } }), el('button', { class: 'btn', text: t('back'), onclick: function () { all(list); } })]));
    };
    versions(p.id).then(all, function () { all([]); });
  }

  /* ---------- القفل ---------- */

  var open = {}; /* صفحات مفتوحة الآن: المعرّف ← {key, plain, seq}. في الذاكرة فقط. */
  function b64(buf) { var s = ''; new Uint8Array(buf).forEach(function (x) { s += String.fromCharCode(x); }); return btoa(s); }
  function un64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  async function derive(pass, salt, n) {
    var raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: n }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  function secret(p) { var o = content(p); delete o.title; return JSON.stringify(o); }
  async function encrypt(key, salt, text) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return { s: salt, i: b64(iv), c: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new TextEncoder().encode(text))), n: ROUNDS };
  }
  async function decrypt(key, lock) {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(lock.i) }, key, un64(lock.c))));
  }
  /* المحتوى بعد الفك يمر على نفس الفحص الذي تمر به أي بيانات محفوظة. */
  function pour(p, o) {
    var q = C.normalize({ pages: { x: Object.assign({}, o, { title: '' }) } }, N.sanitize).pages.x;
    p.blocks = q.blocks;
    ['props', 'ink'].forEach(function (k) { if (q[k]) p[k] = q[k]; else delete p[k]; });
  }
  function isOpen(id) { return !!open[id]; }

  /* كل تغيير في صفحة مفتوحة يُعاد تشفيره فورًا، والحفظ يأخذ النص المشفر فقط. */
  function reseal() {
    Object.keys(open).forEach(function (id) {
      var p = N.state().pages[id], o = open[id];
      if (!p || !p.lock) { delete open[id]; return; }
      var text = secret(p);
      if (text === o.plain) return;
      o.plain = text;
      var mine = ++o.seq;
      encrypt(o.key, p.lock.s, text).then(function (lock) {
        var q = N.state().pages[id];
        if (open[id] !== o || o.seq !== mine || !q || !q.lock) return;
        o.pending = null;
        q.lock = lock; q.updatedAt = Date.now();
        N.save();
      });
      o.pending = true;
    });
  }

  /* نقفل بعد انتهاء أي تشفير جارٍ، حتى لا نفقد آخر ما كُتب. */
  async function shut(id) {
    var o = open[id];
    if (!o) return;
    reseal();
    for (var i = 0; o.pending && i < 100; i++) await new Promise(function (r) { setTimeout(r, 20); });
    delete open[id];
    var p = N.state().pages[id];
    if (p && p.lock) { p.blocks = [C.newBlock('text')]; delete p.props; delete p.ink; }
    N.forget(id); N.saveNow(); N.render();
  }
  function shutAll() { Object.keys(open).forEach(shut); }

  /* الحالة استُبدلت (مزامنة أو تبويب آخر): ننقل المحتوى المفتوح إليها، أو نفك النسخة الأحدث بنفس المفتاح. */
  function carry(old, next) {
    Object.keys(next.pages).forEach(function (id) {
      var a = old.pages[id], b = next.pages[id];
      if (b.expiresAt) { if (a && !a.expiresAt) drop(id); }
      else if (b.lock) { if (a && !a.lock) { drop(id); N.forget(id); } }
      else if (a && !a.lock && a.updatedAt !== b.updatedAt && JSON.stringify(content(a)) !== JSON.stringify(content(b))) keep(a);
    });
    Object.keys(open).forEach(function (id) {
      var a = old.pages[id], b = next.pages[id], o = open[id];
      if (!a || !b || !b.lock || b.lock.s !== a.lock.s) { delete open[id]; return; }
      if (b.lock.c === a.lock.c) { b.blocks = a.blocks; ['props', 'ink'].forEach(function (k) { if (a[k]) b[k] = a[k]; }); return; }
      delete open[id];
      decrypt(o.key, b.lock).then(function (data) {
        var p = N.state().pages[id];
        if (!p || !p.lock || p.lock.c !== b.lock.c) return;
        pour(p, data);
        open[id] = { key: o.key, plain: secret(p), seq: 0 };
        N.render();
      }).catch(function () { N.render(); });
    });
  }

  function field(label, auto) { return el('input', { type: 'password', autocomplete: auto, placeholder: label, 'aria-label': label, maxlength: '200', dir: 'auto' }); }

  function lockPage(p) {
    if (!root.crypto || !crypto.subtle) { N.toast(t('fail')); return; }
    if (p.pub) { N.toast(t('pub')); return; }
    var a = field(t('pass'), 'new-password'), b = field(t('again'), 'new-password'), err = el('p', { class: 'late', role: 'alert' });
    var form = el('form', { class: 'lock-form', onsubmit: async function (e) {
      e.preventDefault();
      if (a.value.length < 8) { err.textContent = t('short'); a.focus(); return; }
      if (a.value !== b.value) { err.textContent = t('differ'); b.focus(); return; }
      go.disabled = true; err.textContent = t('working');
      var salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(a.value, salt, ROUNDS), q = N.state().pages[p.id];
      if (!q || q.lock) { modal.close(); return; }
      var text = secret(q), lock = await encrypt(key, b64(salt), text);
      q = N.state().pages[p.id];
      if (!q) { modal.close(); return; }
      q.lock = lock; q.updatedAt = Date.now();
      open[q.id] = { key: key, plain: text, seq: 0 };
      modal.close();
      drop(q.id);
      await shut(q.id);
      N.toast(t('did'));
    } }, [a, b, el('p', { class: 'muted', text: t('warn') }), err]);
    var go = el('button', { class: 'btn primary', type: 'submit', text: t('lock') });
    form.appendChild(go);
    var modal = B.modal(t('lock'), [form]);
    a.focus();
  }

  function unlockPage(p) {
    delete open[p.id];
    delete p.lock;
    p.updatedAt = Date.now();
    N.save(); N.render(); N.toast(t('removed'));
  }

  /* شاشة القفل تغطي الصفحة كلها: العنوان والأدوات والمحتوى. */
  var screen = el('section', { id: 'lockScreen', hidden: '' }), shown = null;
  document.getElementById('main').appendChild(screen);
  function gate(p) {
    var closed = !!p.lock && !open[p.id], key = p.id + root.I18n.lang();
    document.body.classList.toggle('page-locked', closed);
    screen.hidden = !closed;
    if (!closed) { screen.textContent = ''; shown = null; if (!p.lock) seen(p); return closed; }
    if (shown === key) return closed;
    shown = key;
    screen.textContent = '';
    var a = field(t('pass'), 'current-password'), err = el('p', { class: 'late', role: 'alert' }), go = el('button', { class: 'btn primary', type: 'submit', text: t('unlock') });
    screen.appendChild(el('form', { class: 'lock-form', onsubmit: async function (e) {
      e.preventDefault();
      if (!a.value) return;
      go.disabled = true; err.textContent = t('working');
      var q = N.state().pages[p.id];
      try {
        var lock = q.lock, k = await derive(a.value, un64(lock.s), lock.n), data = await decrypt(k, lock);
        q = N.state().pages[p.id];
        if (!q || !q.lock || q.lock.c !== lock.c) { go.disabled = false; err.textContent = ''; return; }
        pour(q, data);
        open[q.id] = { key: k, plain: secret(q), seq: 0 };
        N.forget(q.id); N.render();
      } catch (x) { go.disabled = false; err.textContent = t('wrong'); a.select(); }
    } }, [el('div', { class: 'lock-title' }, [window.Icons.icon('lock', 40), el('strong', { text: t('locked') })]), a, go, err,
      el('button', { class: 'lock-trash', text: root.I18n.t('toTrash'), onclick: function () { N.trash(p.id); N.toast(root.I18n.t('movedToTrash')); } })]));
    return closed;
  }

  var hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > HIDE_LOCK) shutAll();
  });

  /* ---------- الاستبدال في كل الصفحات ---------- */

  function replaceAll() {
    var a = el('input', { type: 'text', dir: 'auto', placeholder: t('find'), 'aria-label': t('find') }), b = el('input', { type: 'text', dir: 'auto', placeholder: t('to'), 'aria-label': t('to') });
    var note = el('p', { role: 'status', text: '' }), timer, undo = null;
    var count = function () { var r = C.replaceAll(N.state(), a.value.trim(), '', true); go.disabled = !r.n; note.textContent = !a.value.trim() ? '' : r.n ? t('count', { n: r.n, p: r.pages.length }) : t('nothing'); };
    var go = el('button', { class: 'btn primary', text: t('go'), onclick: function () {
      var saved = {};
      var r = C.replaceAll(N.state(), a.value.trim(), b.value.trim(), false, function (p) { saved[p.id] = JSON.stringify(content(p)); keep(p); N.forget(p.id); });
      N.save(); N.render();
      note.textContent = t('gone', { n: r.n, p: r.pages.length });
      go.disabled = true; undo.hidden = false;
      undo.onclick = function () {
        Object.keys(saved).forEach(function (id) { var p = N.state().pages[id]; if (p && !p.lock) fill(p, JSON.parse(saved[id])); });
        undo.hidden = true; note.textContent = t('undone');
      };
    } });
    undo = el('button', { class: 'btn', text: t('undo'), hidden: '' });
    go.disabled = true;
    a.addEventListener('input', function () { undo.hidden = true; clearTimeout(timer); timer = setTimeout(count, 200); });
    B.modal(t('rep'), [el('div', { class: 'lock-form' }, [a, b, note, el('p', { class: 'muted', text: t('repNote') })])], [go, undo]);
    a.focus();
  }

  root.NoonerSafe = {
    edited: edited, gate: gate, isOpen: isOpen, reseal: reseal, carry: carry, keep: keep, drop: drop,
    keepJson: function (id, json) { var p = json && JSON.parse(json); if (p) keep(p); },
    forgetAll: function () { open = {}; }, versions: versions,
    menu: function (p) {
      if (p.lock) return open[p.id] ? [{ label: t('lockNow'), icon: 'lock', run: function () { shut(p.id); } }, { label: t('remove'), icon: 'lock-open', run: function () { unlockPage(N.state().pages[p.id]); } }] : [];
      if (p.book) return []; /* كتابة الدفتر وملفاته لا تدخل في السجل ولا القفل */
      var out = [{ label: t('hist'), icon: 'history', run: function () { history(p); } }];
      if (!p.board) out.push({ label: t('lock'), icon: 'lock', run: function () { lockPage(p); } });
      return out;
    },
    data: function () { return [{ label: t('rep'), icon: 'replace', run: replaceAll }]; }
  };
})(window);
