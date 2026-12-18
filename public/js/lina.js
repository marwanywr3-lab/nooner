/* LINA: مساعدة الذكاء الاصطناعي داخل nooner.
   تتذكر المحادثات السابقة (محفوظة على الجهاز) وتقرأ صفحاتك كسياق. المفتاح على الـ Worker وليس هنا. */
(function (root) {
  var KEY = 'nooner.lina.v1';
  var SEND_LAST = 30;      /* عدد الرسائل المرسلة في كل طلب */
  var STORE_LAST = 200;    /* عدد الرسائل المحفوظة على الجهاز */
  var MAX_CONTEXT = 60000; /* حد سياق الصفحات، يطابق الـ Worker */

  var history = load();
  var panel, log, form, input, sendBtn, status;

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
    var pages = Object.keys(root.Nooner.state().pages || {}).map(function (id) { return root.Nooner.state().pages[id]; });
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

  function bubble(role, text) {
    var el = document.createElement('div');
    el.className = 'lina-msg lina-' + role;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }

  function renderHistory() {
    log.textContent = '';
    history.forEach(function (m) { bubble(m.role, m.text); });
  }

  function setBusy(busy) {
    sendBtn.disabled = busy;
    input.disabled = busy;
    status.textContent = busy ? 'LINA تفكر...' : '';
  }

  async function ask(text) {
    history.push({ role: 'user', text: text });
    save();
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
      var msg = e.message === 'signin'
        ? 'سجّل دخول عشان تستخدم LINA.'
        : 'ما قدرت أرد الحين. حاول مرة ثانية.';
      bubble('error', msg);
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  function build() {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'linaBtn';
    btn.textContent = 'LINA';
    var anchor = document.getElementById('signOutBtn') || document.getElementById('accountBtn');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(btn, anchor.nextSibling);

    panel = document.createElement('section');
    panel.id = 'linaPanel';
    panel.hidden = true;
    panel.innerHTML =
      '<header><strong>LINA</strong><button type="button" id="linaClose" aria-label="إغلاق">×</button></header>' +
      '<div id="linaLog"></div><div id="linaStatus"></div>' +
      '<form id="linaForm"><input id="linaInput" autocomplete="off" placeholder="اكتب لـ LINA..."><button id="linaSend" type="submit">إرسال</button></form>';
    document.body.appendChild(panel);

    log = document.getElementById('linaLog');
    form = document.getElementById('linaForm');
    input = document.getElementById('linaInput');
    sendBtn = document.getElementById('linaSend');
    status = document.getElementById('linaStatus');

    btn.addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) { renderHistory(); input.focus(); }
    });
    document.getElementById('linaClose').addEventListener('click', function () { panel.hidden = true; });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) return;
      input.value = '';
      ask(text);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})(typeof window !== 'undefined' ? window : globalThis);
