/* LINA: مساعدة الذكاء الاصطناعي داخل nooner.
   زر عائم يفتح لوحة محادثة جانبية. المحادثات محفوظة على الجهاز، وLINA تقرأ صفحاتك ومحادثاتك السابقة كسياق،
   وتنشئ الصفحات وتعدّلها عبر actions.js.
   المفتاح على الـ Worker وليس هنا. الشعار: icons/lina.png. */
(function (root) {
  var KEY = 'nooner.lina.v2';
  var OLD_KEY = 'nooner.lina.v1';
  var LOGO = 'icons/lina.png';
  var SEND_LAST = 12;        /* رسائل المحادثة الحالية المرسلة في كل طلب */
  var MAX_CHATS = 50;
  var MAX_CHAT_MSGS = 200;
  var PAGES_BUDGET = 30000;  /* الصفحة المفتوحة أولًا ثم الأحدث. كل زيادة هنا ترفع تكلفة كل سؤال */
  var CHATS_BUDGET = 3000;

  var T = {
    ar: {
      greet: 'كيف أقدر أساعدك اليوم؟', placeholder: 'اسأل LINA...', send: 'إرسال', close: 'إغلاق',
      newChat: 'محادثة جديدة', history: 'المحادثات السابقة', noHistory: 'ما فيه محادثات سابقة.', untitled: 'محادثة جديدة',
      del: 'حذف', delConfirm: 'تحذف هذي المحادثة؟', thinking: 'LINA تفكر...',
      signin: 'سجّل دخول عشان تستخدم LINA.', fail: 'ما قدرت أرد الحين. حاول مرة ثانية.',
      limit: 'خلصت طلباتك اليوم (30 طلب). تتجدد الساعة 12 بالليل بتوقيت السعودية.', left: 'باقي لك اليوم: ', refused: 'ما أقدر أساعد في هذا الطلب.', cut: 'الطلب طويل وما اكتمل. قسّمه على أكثر من طلب.',
      s1: 'لخّص آخر صفحاتي', s2: 'رتّب الصفحة المفتوحة', s3: 'أنشئ صفحة فيها خطة ليومي', s4: 'أنشئ صفحة مهام من ملاحظاتي',
      created: 'أنشأت', edited: 'عدّلت', undo: 'تراجع', undone: 'تم التراجع', done: 'تم.', partial: 'بعض التعديلات لم تُنفَّذ.', none: 'لم يُنفَّذ أي تعديل. حدّد لي الصفحة وحاول مرة ثانية.',
      undoAsk: 'تغيّرت الصفحة بعد تعديل LINA. التراجع يلغي تعديلاتك اللاحقة عليها أيضًا. تكمل؟'
    },
    en: {
      greet: 'How can I help you today?', placeholder: 'Ask LINA...', send: 'Send', close: 'Close',
      newChat: 'New chat', history: 'Previous chats', noHistory: 'No previous chats yet.', untitled: 'New chat',
      del: 'Delete', delConfirm: 'Delete this chat?', thinking: 'LINA is thinking...',
      signin: 'Sign in to use LINA.', fail: 'I could not answer right now. Please try again.',
      limit: 'You have used your 30 requests for today. They renew at midnight, Saudi time.', left: 'Left today: ', refused: 'I can’t help with this request.', cut: 'This request was too long to finish. Split it into smaller ones.',
      s1: 'Summarize my recent pages', s2: 'Tidy up the open page', s3: 'Create a page with a plan for my day', s4: 'Create a task page from my notes',
      created: 'Created', edited: 'Edited', undo: 'Undo', undone: 'Undone', done: 'Done.', partial: 'Some changes could not be made.', none: 'No changes were made. Tell me which page and try again.',
      undoAsk: 'The page changed after LINA edited it. Undo also removes your later edits to it. Continue?'
    }
  };
  function t(k) {
    var lang = (document.documentElement.lang || 'en').slice(0, 2);
    return (T[lang] || T.en)[k];
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  var store = load();
  var fab, panel, log, input, sendBtn, status, titleEl, sideNew;
  var showingHistory = false;
  var undos = {}; /* نسخ التراجع لهذه الجلسة فقط: معرّف الرسالة ← لقطات الصفحات */

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.chats)) return s;
    } catch (e) { /* نبدأ من جديد */ }
    /* ترحيل المحادثة الواحدة القديمة */
    var chats = [];
    try {
      var old = JSON.parse(localStorage.getItem(OLD_KEY));
      if (Array.isArray(old) && old.length) {
        chats.push({ id: uid(), title: titleFrom(old), updatedAt: Date.now(), messages: old });
      }
    } catch (e) { /* لا شيء */ }
    return { current: chats.length ? chats[0].id : null, chats: chats };
  }
  function save() {
    store.chats.sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    store.chats = store.chats.slice(0, MAX_CHATS);
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ممتلئ */ }
  }
  function titleFrom(messages) {
    var first = messages.filter(function (m) { return m.role === 'user'; })[0];
    return first ? first.text.replace(/\s+/g, ' ').slice(0, 40) : '';
  }

  function chat() {
    var c = store.chats.filter(function (x) { return x.id === store.current; })[0];
    if (!c) {
      c = { id: uid(), title: '', updatedAt: Date.now(), messages: [] };
      store.chats.push(c);
      store.current = c.id;
    }
    return c;
  }

  /* ذاكرة المحادثات السابقة (غير الحالية): آخر رسائل كل محادثة، الأحدث أولاً. */
  function chatsMemory() {
    var out = [], total = 0;
    store.chats.filter(function (c) { return c.id !== store.current && c.messages.length; })
      .slice(0, 10).forEach(function (c) {
        var lines = c.messages.slice(-6).map(function (m) {
          return (m.role === 'user' ? 'المستخدم: ' : 'LINA: ') + m.text.slice(0, 300);
        });
        var chunk = '## محادثة سابقة: ' + (c.title || t('untitled')) + '\n' + lines.join('\n');
        if (total + chunk.length > CHATS_BUDGET) return;
        total += chunk.length;
        out.push(chunk);
      });
    return out.length ? '\n\n# المحادثات السابقة\n' + out.join('\n\n') : '';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function logo(size) {
    var img = document.createElement('img');
    img.src = LOGO;
    img.alt = '';
    img.width = size;
    img.height = size;
    img.className = 'lina-logo';
    return img;
  }

  function bubble(role, text) {
    var b = el('div', 'lina-msg lina-' + role, text);
    b.setAttribute('dir', 'auto');
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
  }

  /* بطاقة ما فعلته LINA: رابط لكل صفحة وزر تراجع. */
  function changes(m) {
    var box = el('div', 'lina-done');
    m.done.forEach(function (d) {
      var b = el('button', 'lina-page', t(d.kind === 'created' ? 'created' : 'edited') + ': ' + (d.title || t('untitled')));
      b.type = 'button';
      b.setAttribute('dir', 'auto');
      b.addEventListener('click', function () { var s = root.Nooner.state(); if (s.pages[d.id] && root.Core.isLive(s, d.id)) { root.Nooner.openPage(d.id); if (innerWidth < 760) open(false); } });
      box.appendChild(b);
    });
    if (m.undone) box.appendChild(el('small', '', t('undone')));
    else if (undos[m.id]) {
      var u = el('button', 'lina-undo', t('undo'));
      u.type = 'button';
      u.addEventListener('click', function () {
        var s = root.Nooner.state();
        if (root.NoonerActions.changedSince(s, undos[m.id]) && !confirm(t('undoAsk'))) return;
        root.NoonerActions.revert(s, undos[m.id]);
        delete undos[m.id];
        m.undone = true;
        save();
        root.Nooner.save(); root.Nooner.render();
        render();
      });
      box.appendChild(u);
    }
    log.appendChild(box);
    log.scrollTop = log.scrollHeight;
  }
  function show(m) { bubble(m.role, m.text); if (m.done && m.done.length) changes(m); }

  /* ما فعلته LINA سابقًا يُرسل كملاحظة نصية كي تتذكره في الرد التالي. */
  function sent(m) {
    var note = (m.done || []).map(function (d) { return '\n[' + (m.undone ? 'تراجع المستخدم عن: ' : 'تم: ') + d.kind + ' "' + d.title + '" page_id ' + d.id + ']'; }).join('').slice(0, 1000);
    return { role: m.role, text: m.text.slice(0, 4000 - note.length) + note };
  }

  function renderEmpty() {
    var box = el('div', 'lina-empty');
    box.appendChild(logo(56));
    box.appendChild(el('h2', '', t('greet')));
    ['s1', 's2', 's3', 's4'].forEach(function (k) {
      var b = el('button', 'lina-suggest', t(k));
      b.type = 'button';
      b.addEventListener('click', function () { ask(t(k)); });
      box.appendChild(b);
    });
    log.appendChild(box);
  }

  function renderHistory() {
    log.textContent = '';
    var list = store.chats.filter(function (c) { return c.messages.length; });
    if (!list.length) { log.appendChild(el('div', 'lina-error', t('noHistory'))); return; }
    list.forEach(function (c) {
      var row = el('div', 'lina-row' + (c.id === store.current ? ' is-current' : ''));
      var open = el('button', 'lina-row-main', c.title || t('untitled'));
      open.type = 'button';
      open.setAttribute('dir', 'auto');
      open.addEventListener('click', function () { store.current = c.id; save(); showingHistory = false; render(); });
      var del = el('button', 'lina-icon', '×');
      del.type = 'button';
      del.title = t('del');
      del.setAttribute('aria-label', t('del'));
      del.addEventListener('click', function () {
        if (!confirm(t('delConfirm'))) return;
        store.chats = store.chats.filter(function (x) { return x.id !== c.id; });
        if (store.current === c.id) store.current = null;
        save();
        renderHistory();
      });
      row.appendChild(open);
      row.appendChild(del);
      log.appendChild(row);
    });
  }

  function render() {
    titleEl.textContent = showingHistory ? t('history') : 'LINA';
    if (showingHistory) { renderHistory(); return; }
    log.textContent = '';
    var c = chat();
    if (!c.messages.length) { renderEmpty(); return; }
    c.messages.forEach(show);
  }

  function setBusy(busy) {
    sendBtn.disabled = busy;
    status.textContent = busy ? t('thinking') : '';
  }

  async function ask(text) {
    if (sendBtn.disabled) return;
    showingHistory = false;
    var c = chat();
    var wasEmpty = !c.messages.length;
    c.messages.push({ role: 'user', text: text });
    c.messages = c.messages.slice(-MAX_CHAT_MSGS);
    if (!c.title) c.title = titleFrom(c.messages);
    c.updatedAt = Date.now();
    save();
    titleEl.textContent = 'LINA';
    if (wasEmpty) log.textContent = '';
    bubble('user', text);
    setBusy(true);
    var left = null;
    try {
      var token = await root.NoonerSync.token();
      if (!token) throw new Error('signin');
      var view = root.NoonerActions.context(root.Nooner.state(), PAGES_BUDGET);
      var res = await fetch(root.NoonerSync.syncUrl().replace(/\/$/, '') + '/api/ai', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: c.messages.slice(-SEND_LAST).map(sent),
          context: view.text + chatsMemory(), tools: true, today: root.Core.dayTitle()
        })
      });
      var data = await res.json().catch(function () { return {}; });
      if (typeof data.left === 'number') left = data.left;
      if (!res.ok) throw new Error({ daily_limit: 'limit', refused: 'refused' }[data.error] || 'fail');
      var msg = { id: uid(), role: 'assistant', text: data.text || '' };
      if (data.actions) {
        if (document.activeElement && document.activeElement.closest('#page')) document.activeElement.blur();
        var made = root.NoonerActions.apply(root.Nooner.state(), view, data.actions, root.Nooner.sanitize);
        if (made.done.length) {
          msg.done = made.done;
          undos[msg.id] = made.undo;
          Object.keys(made.undo.pages).forEach(function (id) { root.NoonerSafe.keepJson(id, made.undo.pages[id]); root.Nooner.forget(id); });
          msg.text = (msg.text || t('done')) + (made.failed ? '\n' + t('partial') : '');
          root.Nooner.save(); root.Nooner.render();
        } else msg.text = t('none');
      }
      if (data.cut) msg.text = (msg.text ? msg.text + '\n' : '') + t('cut');
      c.messages.push(msg);
      c.updatedAt = Date.now();
      save();
      if (store.current === c.id && !showingHistory) show(msg);
    } catch (e) {
      /* رسالة الخطأ لا تُحفظ، لكن سؤالك بقي في المحادثة */
      if (store.current === c.id && !showingHistory) bubble('error', t(['signin', 'limit', 'refused'].indexOf(e.message) >= 0 ? e.message : 'fail'));
    } finally {
      setBusy(false);
      if (left !== null && left <= 5) status.textContent = t('left') + left;
      input.focus();
    }
  }

  function open(on) {
    panel.hidden = !on;
    fab.hidden = on;
    document.body.classList.toggle('lina-open', on);
    if (on) { render(); input.focus(); }
  }

  function newChat() {
    var c = chat();
    if (c.messages.length) {
      var fresh = { id: uid(), title: '', updatedAt: Date.now(), messages: [] };
      store.chats.push(fresh);
      store.current = fresh.id;
      save();
    }
    showingHistory = false;
    open(true);
    render();
  }

  function grow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
  }

  function submit() {
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    grow();
    ask(text);
  }

  function iconButton(label, glyph, onClick) {
    var b = el('button', 'lina-icon', glyph);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function build() {
    fab = el('button', 'lina-fab');
    fab.type = 'button';
    fab.id = 'linaFab';
    fab.setAttribute('aria-label', 'LINA');
    fab.appendChild(logo(60));
    document.body.appendChild(fab);

    var side = el('button');
    side.type = 'button';
    side.id = 'linaBtn';
    side.appendChild(logo(24));
    side.appendChild(el('span', '', 'LINA'));

    sideNew = el('button');
    sideNew.type = 'button';
    sideNew.id = 'linaNew';
    sideNew.appendChild(el('span', 'lina-plus', '+'));
    sideNew.appendChild(el('span', '', t('newChat')));

    var anchor = document.getElementById('signOutBtn') || document.getElementById('accountBtn');
    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(side, anchor.nextSibling);
      anchor.parentNode.insertBefore(sideNew, side.nextSibling);
    }

    panel = document.createElement('aside');
    panel.id = 'linaPanel';
    panel.hidden = true;

    var head = el('header', 'lina-head');
    head.appendChild(logo(28));
    titleEl = el('strong', '', 'LINA');
    head.appendChild(titleEl);
    head.appendChild(el('span', 'lina-grow'));
    head.appendChild(iconButton(t('newChat'), '+', newChat));
    head.appendChild(iconButton(t('history'), '☰', function () { showingHistory = !showingHistory; render(); }));
    head.appendChild(iconButton(t('close'), '×', function () { open(false); }));

    log = el('div', 'lina-log');
    status = el('div', 'lina-status');

    var form = el('form', 'lina-form');
    input = el('textarea', 'lina-input');
    input.rows = 1;
    input.placeholder = t('placeholder');
    input.setAttribute('dir', 'auto');
    sendBtn = el('button', 'lina-send', '↑');
    sendBtn.type = 'submit';
    sendBtn.title = t('send');
    sendBtn.setAttribute('aria-label', t('send'));
    form.appendChild(input);
    form.appendChild(sendBtn);

    panel.appendChild(head);
    panel.appendChild(log);
    panel.appendChild(status);
    panel.appendChild(form);
    document.body.appendChild(panel);

    fab.addEventListener('click', function () { open(true); });
    side.addEventListener('click', function () { open(panel.hidden); });
    sideNew.addEventListener('click', newChat);
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    input.addEventListener('input', grow);
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submit(); }
      if (e.key === 'Escape') open(false);
    });
  }

  root.NoonerLina = { ask: function (text) { newChat(); ask(text); } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(typeof window !== 'undefined' ? window : globalThis);
