import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import C from '../public/js/core.js';
import { createServer } from '../server.js';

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
  assert.equal(s.theme, 'dark');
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

test('النسخة السابقة تنتقل: الأيقونات من الرموز إلى الأسماء، والمظهر داكن', () => {
  const s = C.normalize({ version: 1, theme: 'light', order: ['aaa', 'bbb'], pages: { aaa: { icon: '📚' }, bbb: { icon: 'x"><img>' } } });
  assert.equal(s.pages.aaa.icon, 'book-open');
  assert.equal(s.pages.bbb.icon, 'file');
  assert.equal(s.theme, 'dark');
  assert.equal(C.normalize({ version: 2, theme: 'light', pages: {} }).theme, 'light');
});

test('التبويبات المحفوظة تُنظف', () => {
  const s = C.normalize({ version: 2, order: ['aaa'], pages: { aaa: {} }, tabs: ['aaa', 'aaa', 'zzz', 5, '__proto__'], flags: { backedUp: 'yes', hideStart: true } });
  assert.deepEqual(s.tabs, ['aaa']);
  assert.deepEqual(s.flags, { backedUp: false, hideStart: true });
});

test('الخادم يقدّم الملفات العامة فقط', async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const get = (path) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path }, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject);
  });
  try {
    assert.equal(await get('/'), 200);
    assert.equal(await get('/js/icons.js'), 200);
    for (const path of ['/server.js', '/package.json', '/js/package.json', '/..%2fserver.js', '/..%5cserver.js', '/%E0%A4%A', '/api/status']) {
      assert.ok(await get(path) >= 400, path);
    }
  } finally { server.closeAllConnections(); server.close(); }
});
