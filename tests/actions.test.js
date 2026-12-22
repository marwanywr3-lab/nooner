import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';
import A from '../public/js/actions.js';
import { handleAi } from '../worker/index.js';

function setup() {
  const s = C.defaultState();
  const p = C.createPage(s, null, { title: 'List', blocks: C.markdownToBlocks('# Shop\n- [ ] milk\n- [ ] bread') });
  s.currentId = p.id;
  const go = (...actions) => A.apply(s, A.context(s, 50000), actions.map(([name, args]) => ({ name, args })));
  const md = (id = p.id) => C.blocksToMarkdown(s.pages[id].blocks, () => 'sub', 'Page');
  return { s, p, go, md };
}

test('context numbers blocks and skips trashed pages', () => {
  const { s, p } = setup();
  C.trashPage(s, C.createPage(s, null, { title: 'Secret old' }).id);
  const text = A.context(s, 50000).text;
  assert.ok(text.includes(`page_id: ${p.id}`));
  assert.match(text, /\[2\] - \[ \] milk/);
  assert.ok(!text.includes('Secret old'));
});

test('edits, appends, renames and undoes everything together', () => {
  const { s, p, go, md } = setup();
  const before = md();
  const r = go(['edit_block', { page_id: p.id, block: 2, markdown: '- [x] milk' }], ['edit_block', { page_id: p.id, block: 3, markdown: '' }],
    ['append_to_page', { page_id: p.id, markdown: '| A | B |\n|---|---|\n| 1 | x\\|y |' }], ['rename_page', { page_id: p.id, title: 'Groceries' }]);
  assert.equal(r.failed, 0);
  assert.deepEqual(r.done, [{ id: p.id, title: 'Groceries', kind: 'edited' }]);
  assert.match(md(), /- \[x\] milk/);
  assert.ok(!md().includes('bread'));
  assert.deepEqual(s.pages[p.id].blocks.at(-1).data.rows, [['A', 'B'], ['1', 'x|y']]);
  assert.equal(A.changedSince(s, r.undo), false);
  s.pages[p.id].updatedAt++;
  assert.equal(A.changedSince(s, r.undo), true);
  A.revert(s, r.undo);
  assert.equal(md(), before);
  assert.equal(s.pages[p.id].title, 'List');
});

test('creates a parent with children, and undo sends them to trash', () => {
  const { s, p, go } = setup();
  const r = go(['create_page', { title: 'Course', markdown: 'Intro', key: 'c' }], ['create_page', { title: 'Lesson', markdown: '- a', parent_id: 'c' }], ['create_page', { title: 'Sub', markdown: 'x', parent_id: p.id }]);
  assert.deepEqual(r.done.map((d) => d.kind), ['created', 'created', 'created']);
  assert.equal(s.pages[r.done[1].id].parentId, r.done[0].id);
  assert.ok(s.pages[p.id].blocks.some((b) => b.pageId === r.done[2].id));
  A.revert(s, r.undo);
  assert.ok(r.done.every((d) => !C.isLive(s, d.id)));
  assert.ok(!s.pages[p.id].blocks.some((b) => b.type === 'page'));
});

test('refuses unknown tools, unseen pages, boards and non-text blocks', () => {
  const { s, p, go } = setup();
  const board = C.createPage(s, null, { title: 'B', kind: 'board' });
  s.pages[p.id].blocks.push(C.newBlock('image'));
  const before = JSON.stringify(s);
  const r = go(['delete_page', { page_id: p.id }], ['constructor', {}], ['append_to_page', { page_id: 'nope', markdown: 'x' }], ['append_to_page', { page_id: '__proto__', markdown: 'x' }],
    ['append_to_page', { page_id: board.id, markdown: 'x' }], ['edit_block', { page_id: p.id, block: 4, markdown: 'x' }], ['edit_block', { page_id: p.id, block: 99, markdown: 'x' }], ['create_page', { title: '', markdown: 'x' }]);
  assert.equal(r.failed, 8);
  assert.equal(JSON.stringify(s), before);
});

test('rewrite keeps images and subpages, and is refused when the page was cut', () => {
  const { s, p, go, md } = setup();
  s.pages[p.id].blocks.push(C.newBlock('image'), C.newBlock('database'));
  go(['rewrite_page', { page_id: p.id, markdown: 'New text' }]);
  assert.deepEqual(s.pages[p.id].blocks.map((b) => b.type), ['text', 'image', 'database']);
  const cut = A.context(s, 120);
  const r = A.apply(s, cut, [{ name: 'rewrite_page', args: { page_id: p.id, markdown: 'gone' } }]);
  assert.equal(r.failed, 1);
  assert.ok(md().includes('New text'));
});

test('database rows: add, update, and ignore invalid values', () => {
  const { s, p, go } = setup();
  s.pages[p.id].blocks = [C.newBlock('database', { data: { view: 'table', cols: [{ id: 'a', n: 'Name', t: 'text' }, { id: 'b', n: 'State', t: 'select', o: ['Open', 'Done'] }, { id: 'c', n: 'Due', t: 'date' }], rows: [] } })];
  go(['set_database_row', { page_id: p.id, block: 1, values: [{ column: 'name', value: 'Ship' }, { column: 'State', value: 'open' }, { column: 'Due', value: 'tomorrow' }] }]);
  const rows = () => s.pages[p.id].blocks[0].data.rows.map((r) => r.c);
  assert.deepEqual(rows(), [{ a: 'Ship', b: 'Open' }]);
  const r = go(['set_database_row', { page_id: p.id, block: 1, row: 1, values: [{ column: 'State', value: 'Done' }] }], ['set_database_row', { page_id: p.id, block: 1, row: 5, values: [{ column: 'Name', value: 'x' }] }]);
  assert.equal(r.failed, 1);
  assert.deepEqual(rows(), [{ a: 'Ship', b: 'Done' }]);
});

test('worker offers tools only when asked and passes back only known calls', async () => {
  let payload;
  const parts = [{ text: 'secret thinking', thought: true }, { functionCall: { name: 'create_page', args: { title: 'T', markdown: 'x' } }, thoughtSignature: 's' }, { functionCall: { name: 'delete_all', args: {} } }];
  const call = async (extra) => handleAi(new Request('https://w/api/ai', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify({ messages: [{ role: 'user', text: 'hi' }], ...extra }) }), {
    verify: async () => ({ sub: 'user_a' }), parties: [], apiKey: 'k', fetchImpl: async (u, init) => { payload = JSON.parse(init.body); return new Response(JSON.stringify({ candidates: [{ content: { parts } }] })); }
  });
  assert.deepEqual(await (await call({ tools: true, today: '2026-12-22' })).json(), { text: '', actions: [{ name: 'create_page', args: { title: 'T', markdown: 'x' } }] });
  assert.ok(payload.tools[0].functionDeclarations.length >= 6);
  assert.match(payload.systemInstruction.parts[0].text, /2026-12-22/);
  assert.equal((await call({})).status, 502);
  assert.equal(payload.tools, undefined);
});
