import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import C from '../public/js/core.js';
import { createServer, buildPrompt } from '../server.js';
import { UserError, MODELS } from '../server/providers.js';

function tree() {
  const s = C.defaultState();
  const a = C.createPage(s, null, { title: 'أ' });
  const b = C.createPage(s, a.id, { title: 'ب' });
  const c = C.createPage(s, b.id, { title: 'ج' });
  return { s, a, b, c };
}
const types = (blocks) => blocks.map((b) => b.type);
const make = (...spec) => spec.map(([type, indent = 0, html = '']) => C.newBlock(type, { indent, html }));

test('شجرة الصفحات والمسار', () => {
  const { s, a, b, c } = tree();
  assert.deepEqual(C.children(s, null).map((p) => p.id), [a.id]);
  assert.deepEqual(C.descendants(s, a.id), [b.id, c.id]);
  assert.deepEqual(C.breadcrumbs(s, c.id).map((p) => p.title), ['أ', 'ب', 'ج']);
});

test('المهملات تخفي الفرعية، والاستعادة ترجعها', () => {
  const { s, a, c } = tree();
  C.trashPage(s, a.id);
  assert.equal(C.isLive(s, c.id), false);
  C.restorePage(s, a.id);
  assert.equal(C.isLive(s, c.id), true);
  C.trashPage(s, c.id);
  C.trashPage(s, a.id);
  C.restorePage(s, c.id);
  assert.equal(C.isLive(s, c.id), true);
  assert.equal(c.parentId, null, 'أبوها في المهملات فتنتقل للأعلى');
});

test('الحذف النهائي يشمل الأبناء', () => {
  const { s, a } = tree();
  C.deleteForever(s, a.id);
  assert.deepEqual(s.order, []);
  assert.deepEqual(s.pages, {});
});

test('لا يمكن نقل صفحة إلى داخل نفسها', () => {
  const { s, a, c } = tree();
  assert.equal(C.movePage(s, a.id, c.id), false);
  assert.equal(C.movePage(s, a.id, a.id), false);
  assert.equal(C.movePage(s, c.id, null), true);
});

test('تكرار الصفحة ينسخ الفرعية ويعيد ربطها', () => {
  const { s, a, b } = tree();
  a.blocks.push(C.newBlock('page', { pageId: b.id }));
  const copy = C.duplicatePage(s, a.id);
  const [kid] = C.children(s, copy.id);
  assert.notEqual(kid.id, b.id);
  assert.equal(copy.blocks.at(-1).pageId, kid.id);
  assert.equal(C.children(s, kid.id).length, 1);
});

test('نقل الكتلة يأخذ توابعها', () => {
  const blocks = make(['text', 0, '1'], ['bullet', 1, '1.1'], ['text', 0, '2'], ['text', 0, '3']);
  assert.deepEqual(C.moveRange(blocks, 0, 3).map((b) => b.html), ['2', '1', '1.1', '3']);
  assert.deepEqual(C.moveRange(blocks, 3, 0).map((b) => b.html), ['3', '1', '1.1', '2']);
  assert.deepEqual(C.moveRange(blocks, 0, 1).map((b) => b.html), ['1', '1.1', '2', '3']);
});

test('القسم المطوي يخفي ما تحته فقط', () => {
  const blocks = make(['toggle'], ['text', 1], ['text', 2], ['text', 0]);
  blocks[0].open = false;
  assert.equal(C.visibleBlocks(blocks).length, 2);
});

test('ترقيم القوائم متداخل', () => {
  const blocks = make(['number'], ['number', 1], ['number'], ['text'], ['number']);
  assert.deepEqual([0, 1, 2, 4].map((i) => C.listNumber(blocks, i)), [1, 1, 2, 1]);
});

test('اختصارات Markdown أثناء الكتابة', () => {
  const cases = { '# ': 'h1', '### ': 'h3', '- ': 'bullet', '1. ': 'number', '[] ': 'todo', '> ': 'toggle', '" ': 'quote', '```': 'code', '---': 'divider' };
  for (const [input, type] of Object.entries(cases)) assert.equal(C.shortcutFor(input), type, input);
  assert.equal(C.shortcutFor('سعر - '), null);
});

test('تحويل Markdown إلى كتل مع تهريب HTML', () => {
  const blocks = C.markdownToBlocks('## عنوان\n- [x] تم\n  - فرعي\n1. أول\n> قول\n---\n```\n<b>x</b>\n```\n<img src=x onerror=alert(1)> **غليظ**');
  assert.deepEqual(types(blocks), ['h2', 'todo', 'bullet', 'number', 'quote', 'divider', 'code', 'text']);
  assert.equal(blocks[1].checked, true);
  assert.equal(blocks[2].indent, 1);
  assert.equal(blocks[6].html, '&lt;b&gt;x&lt;/b&gt;');
  assert.equal(blocks[7].html, '&lt;img src=x onerror=alert(1)&gt; <b>غليظ</b>');
});

test('الروابط غير الآمنة لا تصير روابط', () => {
  assert.doesNotMatch(C.inlineMarkdown('[x](javascript:alert(1))'), /<a /);
  assert.match(C.inlineMarkdown('[x](https://example.com)'), /<a href="https:\/\/example\.com">x<\/a>/);
  assert.equal(C.inlineMarkdown('`**a**`'), '<code>**a**</code>');
});

test('تصدير Markdown', () => {
  const md = '# أ\n\n- [ ] ب\n\n1. ج\n\n2. د\n\n**ه** و`ز`';
  assert.equal(C.blocksToMarkdown(C.markdownToBlocks(md)), md);
});

test('البحث يتجاهل التشكيل والهمزات ويستثني المهملات', () => {
  const s = C.defaultState();
  const p = C.createPage(s, null, { title: 'أهدافُ السنة', blocks: C.markdownToBlocks('قراءة الكتب') });
  assert.equal(C.search(s, 'اهداف')[0].page.id, p.id);
  assert.equal(C.search(s, 'قراءه')[0].snippet, 'قراءة الكتب');
  C.trashPage(s, p.id);
  assert.equal(C.search(s, 'اهداف').length, 0);
});

test('عدّ الكلمات', () => {
  assert.deepEqual(C.stats(make(['text', 0, 'مرحبا <b>بالعالم</b>'], ['divider'])), { words: 2, chars: 13 });
});

test('إصلاح البيانات التالفة', () => {
  for (const bad of [null, 5, 'x', {}, { pages: null }]) assert.deepEqual(C.normalize(bad).order, []);
  const s = C.normalize({
    order: ['aaa', 'aaa', 'zzz'], currentId: 'nope', theme: 'pink',
    pages: {
      aaa: { parentId: 'bbb', blocks: [null, { type: 'evil', indent: 99, color: 'x"', html: 7 }] },
      bbb: { parentId: 'aaa', blocks: 'no' },
      'bad id"': { title: 'x' },
    },
  });
  assert.deepEqual(s.order, ['aaa', 'bbb']);
  assert.ok(!s.pages.aaa.parentId || !s.pages.bbb.parentId, 'الحلقة مقطوعة');
  assert.equal(s.pages.aaa.blocks[0].type, 'text');
  assert.equal(s.pages.aaa.blocks[0].indent, 5);
  assert.equal(s.pages.aaa.blocks[0].color, '');
  assert.equal(s.pages.bbb.blocks.length, 1);
  assert.equal(s.currentId, null);
  assert.equal(s.theme, 'light');
});

test('التراجع والإعادة', () => {
  const h = C.createHistory(10);
  h.push('1');
  h.push('2');
  assert.equal(h.undo('3'), '2');
  assert.equal(h.undo('2'), '1');
  assert.equal(h.undo('1'), null);
  assert.equal(h.redo('1'), '2');
});

/* ---------- الخادم: مزودون وهميون، لا طلبات حقيقية ---------- */

const calls = [];
const fake = {
  async *anthropic(args) { calls.push(args); yield { text: 'مر' }; yield { text: 'حبا' }; yield { note: 'ملاحظة' }; },
  async *google() { throw new UserError('e_geminiMissing'); },
};

async function withServer(run) {
  const server = createServer({ providers: fake, status: async () => ({ ok: true }) });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try { await run(server.address().port); } finally { server.closeAllConnections(); server.close(); }
}

function request(port, path, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path, method, headers }, (res) => {
      let data = '';
      res.setEncoding('utf8');
      res.on('data', (d) => { data += d; });
      res.on('end', () => resolve({ status: res.statusCode, body: data }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

const ask = (port, data, headers) => request(port, '/api/ai', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(data),
});

test('النماذج الأربعة المطلوبة فقط', () => {
  assert.deepEqual(Object.keys(MODELS), ['claude-haiku-5-5', 'claude-sonnet-5-5', 'gemini-3.8-flash', 'gemini-4-hydrogen']);
});

test('الخادم يقدّم الملفات العامة فقط', () => withServer(async (port) => {
  assert.equal((await request(port, '/')).status, 200);
  assert.equal((await request(port, '/js/core.js')).status, 200);
  for (const path of ['/.env', '/server.js', '/package.json', '/js/package.json', '/..%2fserver.js', '/..%5cserver.js', '/%E0%A4%A']) {
    assert.ok((await request(port, path)).status >= 400, path);
  }
}));

test('الخادم يرفض المواقع الأخرى', () => withServer(async (port) => {
  const good = { model: 'claude-haiku-5-5', action: 'fix', text: 'نص' };
  assert.equal((await ask(port, good, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await ask(port, good, { Host: 'evil.example' })).status, 403);
  assert.equal((await ask(port, good, { 'Content-Type': 'text/plain' })).status, 415);
}));

test('الخادم يتحقق من الطلب', () => withServer(async (port) => {
  const good = { model: 'claude-haiku-5-5', action: 'fix', text: 'نص' };
  const bad = [{ model: 'claude-opus-5-5' }, { model: '__proto__' }, { action: 'toString' }, { text: '' }, { text: 'x'.repeat(100_001) }, { action: 'ask' }];
  for (const change of bad) assert.equal((await ask(port, { ...good, ...change })).status, 400, JSON.stringify(change).slice(0, 60));
}));

test('الرد يصل على دفعات، والخطأ يصل برسالته', () => withServer(async (port) => {
  const ok = await ask(port, { model: 'claude-sonnet-5-5', action: 'ask', instruction: 'لخّص', text: 'نص' });
  const events = ok.body.trim().split('\n').map(JSON.parse);
  assert.deepEqual(events.map((e) => e.type), ['delta', 'delta', 'done']);
  assert.equal(events[2].note, 'ملاحظة');
  assert.equal(calls.at(-1).model, 'claude-sonnet-5-5');
  assert.match(calls.at(-1).prompt, /<material>\nنص\n<\/material>[\s\S]*لخّص/);
  const failed = await ask(port, { model: 'gemini-4-hydrogen', action: 'fix', text: 'نص' });
  assert.deepEqual(JSON.parse(failed.body.trim()), { type: 'error', code: 'e_geminiMissing' });
}));

test('buildPrompt لا يضيف الطلب إلا في السؤال الحر', () => {
  assert.doesNotMatch(buildPrompt({ action: 'fix', instruction: 'سري', text: 'نص' }), /سري/);
});
