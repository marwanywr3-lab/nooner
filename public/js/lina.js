/* LINA: مساعدة الذكاء الاصطناعي داخل nooner.
   زر عائم يفتح لوحة محادثة جانبية. تتذكر المحادثات السابقة (محفوظة على الجهاز) وتقرأ صفحاتك كسياق.
   المفتاح على الـ Worker وليس هنا. الشعار: استبدل الملف icons/lina.png بشعارك (أو غيّر LOGO). */
(function (root) {
  var KEY = 'nooner.lina.v1';
  var LOGO = 'icons/lina.png';
  var SEND_LAST = 30;      /* عدد الرسائل المرسلة في كل طلب */
  var STORE_LAST = 200;    /* عدد الرسائل المحفوظة على الجهاز */
  var MAX_CONTEXT = 60000; /* حد سياق الصفحات، يطابق الـ Worker */

  var T = {
    ar: {
      greet: 'كيف أقدر أساعدك اليوم؟', placeholder: 'اسأل LINA...', send: 'إرسال', close: 'إغلاق', clear: 'مسح المحادثة',
      clearConfirm: 'تمسح المحادثة وذاكرة LINA منها؟', thinking: 'LINA تفكر...',
      signin: 'سجّل دخول عشان تستخدم LINA.', fail: 'ما قدرت أرد الحين. حاول مرة ثانية.',
      s1: 'لخّص آخر صفحاتي', s2: 'ابحث في ملاحظاتي', s3: 'اكتب لي خطة ليومي', s4: 'اقترح عناوين لصفحاتي'
    },
    en: {
      greet: 'How can I help you today?', placeholder: 'Ask LINA...', send: 'Send', close: 'Close', clear: 'Clear chat',
      clearConfirm: 'Clear this chat and LINA\'s memory of it?', thinking: 'LINA is thinking...',
      signin: 'Sign in to use LINA.', fail: 'I could not answer right now. Please try again.',
      s1: 'Summarize my recent pages', s2: 'Search my notes', s3: 'Plan my day', s4: 'Suggest titles for my pages'
    }
  };
  function t(k) {
    var lang = (document.documentElement.lang || 'en').slice(0, 2);
    return (T[lang] || T.en)[k];
  }

  var history = load();
  var fab, panel, log, input, sendBtn, status;

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(history.slice(-STORE_LAST))); } catch (e) { /* ممتلئ */ }
  }

  function plain(html) {
    if (!html) return '';
    return new DOMParser().parseFromString(html, 'text/html').body.textContent.trim();
  }

  /* نص الصفحات، الأحدث أولاً، بحد أقصى MAX_CONTEXT. */
  function pagesContext() {
    var all = root.Nooner.state().pages || {};
    var pages = Object.keys(all).map(function (id) { return all[id]; });
    pages.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    var out = [], total = 0;
    pages.forEach(function (p) {
      var body = (p.blocks || []).map(function (b) { return plain(b.html); }).filter(Boolean).join('\n');
      var chunk = '## ' + (p.title || 'بدون عنوان') + '\n' + body;
      if (total + chunk.length > MAX_CONTEXT) return;
      total += chunk.length;
      out.push(chunk);
    });
    return out.join('\n\n');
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

  /* الحالة الفارغة: الشعار والترحيب واقتراحات، في أسفل المساحة كما في Notion AI. */
  function renderEmpty() {
    var box = el('div', 'lina-empty');
    box.appendChild(logo(48));
    box.appendChild(el('h2', '', t('greet')));
    ['s1', 's2', 's3', 's4'].forEach(function (k) {
      var b = el('button', 'lina-suggest', t(k));
      b.type = 'button';
      b.addEventListener('click', function () { ask(t(k)); });
      box.appendChild(b);
    });
    log.appendChild(box);
  }

  function render() {
    log.textContent = '';
    if (!history.length) { renderEmpty(); return; }
    history.forEach(function (m) { bubble(m.role, m.text); });
  }

  function setBusy(busy) {
    sendBtn.disabled = busy;
    status.textContent = busy ? t('thinking') : '';
  }

  async function ask(text) {
    if (sendBtn.disabled) return;
    var wasEmpty = !history.length;
    history.push({ role: 'user', text: text });
    save();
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
          messages: history.slice(-SEND_LAST).map(function (m) { return { role: m.role, text: m.text }; }),
          context: pagesContext()
        })
      });
      if (!res.ok) throw new Error('http ' + res.status);
      var data = await res.json();
      history.push({ role: 'assistant', text: data.text });
      save();
      bubble('assistant', data.text);
    } catch (e) {
      /* رسالة الخطأ لا تُحفظ في الذاكرة، لكن سؤال المستخدم بقي محفوظًا فيها. */
      bubble('error', e.message === 'signin' ? t('signin') : t('fail'));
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

  function build() {
    fab = el('button', 'lina-fab');
    fab.type = 'button';
    fab.id = 'linaFab';
    fab.setAttribute('aria-label', 'LINA');
    fab.appendChild(logo(26));
    document.body.appendChild(fab);

    var side = document.createElement('button');
    side.type = 'button';
    side.id = 'linaBtn';
    side.appendChild(logo(16));
    side.appendChild(el('span', '', 'LINA'));
    var anchor = document.getElementById('signOutBtn') || document.getElementById('accountBtn');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(side, anchor.nextSibling);

    panel = document.createElement('aside');
    panel.id = 'linaPanel';
    panel.hidden = true;

    var head = el('header', 'lina-head');
    head.appendChild(logo(22));
    head.appendChild(el('strong', '', 'LINA'));
    head.appendChild(el('span', 'lina-grow'));
    var clear = el('button', 'lina-icon', '⟲');
    clear.type = 'button';
    clear.title = t('clear');
    clear.setAttribute('aria-label', t('clear'));
    clear.addEventListener('click', function () {
      if (!history.length || !confirm(t('clearConfirm'))) return;
      history = [];
      save();
      render();
    });
    var close = el('button', 'lina-icon', '×');
    close.type = 'button';
    close.title = t('close');
    close.setAttribute('aria-label', t('close'));
    close.addEventListener('click', function () { open(false); });
    head.appendChild(clear);
    head.appendChild(close);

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
