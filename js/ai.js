/* لوحة المساعد: ترسل النص إلى الخادم المحلي، والمفاتيح لا تصل المتصفح أبدًا. */
(function () {
  'use strict';

  var C = window.Core;
  var D = window.Daftar;
  var $ = function (s) { return document.querySelector(s); };
  var MAX_CHARS = 100000;

  var target = { blockId: null, selection: '', range: null };
  var job = null;     // الطلب الجاري
  var result = null;  // { text, pageId, blockId, selection, range, scopeIds }
  var status = null;

  function block() {
    var i = target.blockId ? D.indexOf(target.blockId) : -1;
    return i >= 0 ? D.current().blocks[i] : null;
  }

  function scope() {
    if (target.selection) return { label: 'النص المظلّل', text: target.selection, ids: [] };
    var b = block();
    if (b && C.textOf(b.html).trim()) {
      var list = D.current().blocks;
      var i = D.indexOf(b.id);
      var part = list.slice(i, C.rangeEnd(list, i));
      return { label: 'الكتلة المختارة', text: C.blocksToMarkdown(part), ids: part.map(function (x) { return x.id; }) };
    }
    /* دون العنوان وروابط الصفحات الفرعية، حتى لا يكررها «استبدل». */
    var all = D.current().blocks.filter(function (x) { return x.type !== 'page'; });
    return { label: 'الصفحة كاملة', text: C.blocksToMarkdown(all), ids: all.map(function (x) { return x.id; }) };
  }

  function show() {
    $('#aiScope').textContent = 'يعمل على: ' + scope().label;
    var provider = $('#aiModel').value.indexOf('claude') === 0 ? 'anthropic' : 'google';
    var note = $('#aiSetup');
    var message = '';
    if (location.protocol === 'file:') message = 'شغّل الخادم أولًا بالأمر: node server.js';
    else if (status && !status[provider].sdk) message = 'مكتبة المزود غير مثبتة. داخل مجلد daftar شغّل: npm install';
    else if (status && !status[provider].key) {
      message = provider === 'google'
        ? 'أضف GEMINI_API_KEY في ملف .env ثم أعد تشغيل الخادم.'
        : 'سجّل الدخول بالأمر ant auth login، أو أضف ANTHROPIC_API_KEY في ملف .env ثم أعد تشغيل الخادم.';
    }
    note.textContent = message;
    note.hidden = !message;
  }

  function refreshStatus() {
    if (location.protocol === 'file:') { show(); return; }
    fetch('/api/status').then(function (r) { return r.json(); }).then(function (s) { status = s; show(); }).catch(function () { show(); });
  }

  function open(detail) {
    target = { blockId: detail && detail.blockId || null, selection: detail && detail.selection || '', range: detail && detail.range || null };
    $('#ai').hidden = false;
    $('#aiModel').value = D.state().model;
    if (!$('#aiModel').value) $('#aiModel').value = 'claude-haiku-5-5';
    refreshStatus();
    show();
  }

  function buttons(running) {
    $('#aiStop').hidden = !running;
    var ready = !running && !!result && !!result.text;
    $('#aiInsert').hidden = !ready;
    $('#aiCopy').hidden = !ready;
    $('#aiReplace').hidden = !(ready && result.replaceable);
  }

  function run(action, instruction) {
    if (job) job.abort();
    var s = scope();
    if (!s.text.trim()) { D.toast('لا يوجد نص للعمل عليه'); return; }
    if (s.text.length > MAX_CHARS) { D.toast('النص طويل جدًا. ظلّل جزءًا منه.'); return; }
    var output = $('#aiOutput');
    var controller = new AbortController();
    job = controller;
    result = {
      text: '', pageId: D.current().id, blockId: target.blockId, selection: target.selection, range: target.range,
      scopeIds: s.ids, replaceable: action === 'improve' || action === 'fix' || action === 'translate'
    };
    var mine = result;
    output.textContent = 'يفكّر…';
    buttons(true);

    var handle = function (line) {
      if (!line.trim()) return;
      var event = JSON.parse(line);
      if (event.type === 'delta') { mine.text += event.text; output.textContent = mine.text; }
      else if (event.type === 'error') throw new Error(event.message);
      else if (event.type === 'done') {
        mine.finished = true;
        if (event.note) D.toast(event.note);
      }
    };

    fetch('/api/ai', {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: $('#aiModel').value, action: action, instruction: instruction || '', text: s.text })
    }).then(function (response) {
      if (!response.ok) {
        return response.json().catch(function () { return {}; }).then(function (body) { throw new Error(body.error || 'تعذّر الطلب'); });
      }
      var reader = response.body.getReader();
      var decoder = new TextDecoder();
      var buffer = '';
      var pump = function () {
        return reader.read().then(function (chunk) {
          buffer += decoder.decode(chunk.value || new Uint8Array(), { stream: !chunk.done });
          var lines = buffer.split('\n');
          buffer = lines.pop();
          lines.forEach(handle);
          if (!chunk.done) return pump();
          handle(buffer);
          if (!mine.finished) throw new Error('انقطع الرد قبل اكتماله');
        });
      };
      return pump();
    }).catch(function (error) {
      if (job !== controller) return;
      mine.replaceable = false;
      if (error.name === 'AbortError') return;
      output.textContent = (mine.text ? mine.text + '\n\n' : '') + '⚠️ ' + (error.message === 'Failed to fetch' ? 'الخادم لا يستجيب' : error.message);
    }).then(function () {
      if (job !== controller) return;
      job = null;
      if (!mine.text && output.textContent === 'يفكّر…') output.textContent = '';
      buttons(false);
    });
  }

  function samePage() {
    if (result.pageId === D.current().id) return true;
    D.toast('ارجع إلى الصفحة التي طلبت منها أولًا');
    return false;
  }

  $('#aiInsert').addEventListener('click', function () {
    if (!samePage()) return;
    D.apply(C.markdownToBlocks(result.text), result.blockId);
    D.toast('أُدرج. Ctrl+Z للتراجع');
  });

  $('#aiReplace').addEventListener('click', function () {
    if (!samePage()) return;
    var blocks = C.markdownToBlocks(result.text);
    if (!blocks.length) return;
    if (result.selection) {
      var range = result.range;
      var node = range && range.startContainer.isConnected ? range.startContainer : null;
      var content = node && (node.nodeType === 1 ? node : node.parentElement).closest('.content');
      if (!content || range.toString() !== result.selection) { D.toast('تغيّر النص منذ الطلب. استخدم الإدراج.'); return; }
      var holder = document.createElement('span');
      holder.innerHTML = D.sanitize(C.inlineMarkdown(result.text.trim()).replace(/\n/g, '<br>'));
      var copy = range.cloneRange();
      copy.deleteContents();
      copy.insertNode(holder);
      D.replaceBlockHtml(content.parentNode.dataset.id, content.innerHTML);
    } else {
      D.apply(blocks, null, result.scopeIds);
    }
    result = null;
    buttons(false);
    D.toast('استُبدل. Ctrl+Z للتراجع');
  });

  $('#aiCopy').addEventListener('click', function () {
    navigator.clipboard.writeText(result.text).then(function () { D.toast('نُسخ'); }, function () { D.toast('تعذّر النسخ'); });
  });
  $('#aiStop').addEventListener('click', function () {
    if (!job) return;
    job.abort();
    job = null;
    if (result) result.replaceable = false;
    if (result && !result.text) $('#aiOutput').textContent = '';
    buttons(false);
  });

  document.querySelectorAll('[data-ai]').forEach(function (b) {
    b.addEventListener('click', function () { run(b.dataset.ai); });
  });
  $('#aiForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var instruction = $('#aiPrompt').value.trim();
    if (instruction) run('ask', instruction);
  });
  $('#aiModel').addEventListener('change', function () { D.state().model = this.value; D.save(); show(); });
  $('#aiBtn').addEventListener('click', function () { if ($('#ai').hidden) open(); else $('#ai').hidden = true; });
  $('#aiClose').addEventListener('click', function () { $('#ai').hidden = true; });
  document.addEventListener('daftar:ai', function (e) { open(e.detail); });
  document.addEventListener('daftar:page', function () {
    target = { blockId: null, selection: '', range: null };
    if (!$('#ai').hidden) show();
  });
})();
