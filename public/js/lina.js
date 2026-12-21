/* LINA: مساعدة الذكاء الاصطناعي داخل nooner.
   زر عائم يفتح لوحة محادثة جانبية. المحادثات محفوظة على الجهاز، وLINA تقرأ صفحاتك ومحادثاتك السابقة كسياق.
   المفتاح على الـ Worker وليس هنا. الشعار: icons/lina.png. */
(function (root) {
  var KEY = 'nooner.lina.v2';
  var OLD_KEY = 'nooner.lina.v1';
  var LOGO = 'icons/lina.png';
  var SEND_LAST = 30;        /* رسائل المحادثة الحالية المرسلة في كل طلب */
  var MAX_CHATS = 50;
  var MAX_CHAT_MSGS = 200;
  var PAGES_BUDGET = 50000;  /* الحد الكلي للسياق في الـ Worker هو 60000 */
  var CHATS_BUDGET = 8000;

  var T = {
    ar: {
      greet: 'كيف أقدر أساعدك اليوم؟', placeholder: 'اسأل LINA...', send: 'إرسال', close: 'إغلاق',
      newChat: 'محادثة جديدة', history: 'المحادثات السابقة', noHistory: 'ما فيه محادثات سابقة.', untitled: 'محادثة جديدة',
      del: 'حذف', delConfirm: 'تحذف هذي المحادثة؟', thinking: 'LINA تفكر...',
      signin: 'سجّل دخول عشان تستخدم LINA.', fail: 'ما قدرت أرد الحين. حاول مرة ثانية.',
      s1: 'لخّص آخر صفحاتي', s2: 'ابحث في ملاحظاتي', s3: 'اكتب لي خطة ليومي', s4: 'حوّل ملاحظاتي إلى مهام ومواعيد'
    },
    en: {
      greet: 'How can I help you today?', placeholder: 'Ask LINA...', send: 'Send', close: 'Close',
      newChat: 'New chat', history: 'Previous chats', noHistory: 'No previous chats yet.', untitled: 'New chat',
      del: 'Delete', delConfirm: 'Delete this chat?', thinking: 'LINA is thinking...',
      signin: 'Sign in to use LINA.', fail: 'I could not answer right now. Please try again.',
      s1: 'Summarize my recent pages', s2: 'Search my notes', s3: 'Plan my day', s4: 'Turn my notes into tasks and deadlines'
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

  function plain(html) {
    if (!html) return '';
    return new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();
  }

  /* نص الصفحات، الأحدث أولاً، ضمن الميزانية. */
  function pagesContext() {
    var all = root.Nooner.state().pages || {};
    var pages = Object.keys(all).map(function (id) { return all[id]; });
    pages.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var out = [], total = 0;
    pages.forEach(function (p) {
      var body = root.Core ? root.Core.pageText(p) : (p.blocks || []).map(function (b) { return plain(b.html); }).filter(Boolean).join('\n');
      if (p.board) body = '[لوح] ' + body;
      var chunk = '## ' + (p.title || 'بدون عنوان') + '\n' + body;
      if (total + chunk.length > PAGES_BUDGET) return;
      total += chunk.length;
      out.push(chunk);
    });
    return '# الصفحات\n' + out.join('\n\n');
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
    c.messages.forEach(function (m) { bubble(m.role, m.text); });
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
    try {
      var token = await root.NoonerSync.token();
      if (!token) throw new Error('signin');
      var res = await fetch(root.NoonerSync.syncUrl().replace(/\/$/, '') + '/api/ai', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: c.messages.slice(-SEND_LAST).map(function (m) { return { role: m.role, text: m.text }; }),
          context: pagesContext() + chatsMemory()
        })
      });
      if (!res.ok) throw new Error('http ' + res.status);
      var data = await res.json();
      c.messages.push({ role: 'assistant', text: data.text });
      c.updatedAt = Date.now();
      save();
      if (store.current === c.id && !showingHistory) bubble('assistant', data.text);
    } catch (e) {
      /* رسالة الخطأ لا تُحفظ، لكن سؤالك بقي في المحادثة */
      if (store.current === c.id && !showingHistory) bubble('error', e.message === 'signin' ? t('signin') : t('fail'));
    } finally {
      setBusy(false);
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(typeof window !== 'undefined' ? window : globalThis);
