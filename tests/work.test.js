import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';

const roundTrip = (s) => C.normalize(JSON.parse(JSON.stringify(s)));
function withBlock(block) {
  const s = C.defaultState();
  const p = C.createPage(s, null, { title: 'x', blocks: [block] });
  return { s, p };
}

test('table data is made rectangular and bounded', () => {
  const d = C.cleanData('table', { h: false, rows: [['a'], ['b', 'c', 'd'], 'junk', [1, null]] });
  assert.equal(d.h, false);
  assert.ok(d.rows.every((r) => r.length === 3));
  assert.deepEqual(d.rows[0], ['a', '', '']);
  const big = C.cleanData('table', { rows: Array.from({ length: 500 }, () => Array(40).fill('x')) });
  assert.equal(big.rows.length, 200);
  assert.equal(big.rows[0].length, 20);
});

test('database keeps valid columns and rows, drops the rest', () => {
  const d = C.cleanData('database', {
    view: 'bogus',
    cols: [{ id: 'a1', n: 'Name', t: 'text' }, { id: 'a1', n: 'dup', t: 'text' }, { id: 'b2', n: 'S', t: 'select', o: ['x', '', 'y'] }, { id: 'bad id!', n: 'q', t: 'text' }, { id: 'c3', n: 'Done', t: 'check' }],
    rows: [{ id: 'r1', c: { a1: 'hi', b2: 'x', c3: true, zz: 'stray' } }, { id: 'bad id', c: {} }, null, { id: 'r2', c: { c3: 'yes' } }]
  });
  assert.equal(d.view, 'table');
  assert.deepEqual(d.cols.map((c) => c.id), ['a1', 'b2', 'c3']);
  assert.deepEqual(d.cols[1].o, ['x', 'y']);
  assert.deepEqual(d.rows.map((r) => r.id), ['r1', 'r2']);
  assert.deepEqual(d.rows[0].c, { a1: 'hi', b2: 'x', c3: true });
  assert.deepEqual(d.rows[1].c, {});
});

test('a database with no usable columns falls back to the default', () => {
  assert.ok(C.cleanData('database', { cols: [] }).cols.length >= 3);
});

test('image and bookmark reject dangerous URLs', () => {
  assert.equal(C.cleanData('image', { src: 'javascript:alert(1)' }).src, '');
  assert.equal(C.cleanData('image', { src: 'http://insecure.test/a.png' }).src, '');
  assert.equal(C.cleanData('image', { src: 'data:text/html;base64,AAAA' }).src, '');
  assert.equal(C.cleanData('image', { src: 'https://ok.test/a.png' }).src, 'https://ok.test/a.png');
  assert.equal(C.cleanData('image', { src: 'data:image/png;base64,iVBORw0KGgo=' }).src, 'data:image/png;base64,iVBORw0KGgo=');
  assert.equal(C.cleanData('image', { src: 'data:image/png;base64,' + 'A'.repeat(800000) }).src, '');
  assert.equal(C.cleanData('bookmark', { url: 'javascript:alert(1)' }).url, '');
  assert.equal(C.cleanData('bookmark', { url: 'https://a.test/x?y=1', title: 't' }).url, 'https://a.test/x?y=1');
});

test('timer minutes are clamped', () => {
  assert.equal(C.cleanData('timer', { m: 9999 }).m, 180);
  assert.equal(C.cleanData('timer', { m: -5 }).m, 1);
  assert.equal(C.cleanData('timer', {}).m, 25);
});

test('data blocks survive normalize and plain blocks stay data-free', () => {
  const db = C.newBlock('database');
  db.data.rows.push({ id: 'r9', c: { c1: 'Ship it' } });
  const { s, p } = withBlock(db);
  const out = roundTrip(s).pages[p.id].blocks[0];
  assert.equal(out.type, 'database');
  assert.equal(out.data.rows[0].c.c1, 'Ship it');
  assert.equal('data' in C.newBlock('text'), false);
  const plain = withBlock(C.newBlock('text'));
  assert.equal('data' in roundTrip(plain.s).pages[plain.p.id].blocks[0], false);
});

test('board items are validated and connectors must point at real items', () => {
  const s = C.defaultState();
  const p = C.createPage(s, null, { kind: 'board', board: {
    items: [
      { id: 'a', t: 'sticky', x: 1, y: 2, w: 100, h: 100, c: '#eab308', tx: 'idea' },
      { id: 'b', t: 'rect', x: 'NaN', y: 0, w: -5, h: 3, c: 'red', tx: 'box' },
      { id: 'c', t: 'laser', x: 0, y: 0 },
      { id: 'a', t: 'text', x: 0, y: 0 },
      { id: 'd', t: 'draw', p: [[0, 0], [5, 5], ['x', 1]], c: '#ffffff', tool: 'brush', sw: 4 },
      { id: 'e', t: 'draw', p: [] },
      { id: 'f', t: 'image', x: 0, y: 0, w: 50, h: 50, src: 'javascript:1' }
    ],
    conns: [{ id: 'k1', a: 'a', b: 'b' }, { id: 'k2', a: 'a', b: 'zzz' }, { id: 'k3', a: 'a', b: 'a' }]
  } });
  const board = roundTrip(s).pages[p.id].board;
  assert.deepEqual(board.items.map((i) => i.id), ['a', 'b', 'd', 'f']);
  const rect = board.items[1];
  assert.equal(rect.x, 0);
  assert.ok(rect.w >= 20 && rect.h >= 20);
  assert.equal(rect.c, '#fde68a');
  assert.deepEqual(board.items[2].p, [[0, 0], [5, 5]]);
  assert.equal(board.items[3].src, '');
  assert.deepEqual(board.conns.map((c) => c.id), ['k1']);
});

test('board size is capped', () => {
  const items = Array.from({ length: 1700 }, (_, i) => ({ id: 'i' + i, t: 'sticky', x: i, y: 0, w: 50, h: 50 }));
  assert.equal(C.cleanBoard({ items }).items.length, 1500);
});

test('duplicating a board page deep-copies it', () => {
  const s = C.defaultState();
  const p = C.createPage(s, null, { kind: 'board', board: { items: [{ id: 'a', t: 'sticky', x: 0, y: 0, w: 50, h: 50, tx: 'hi' }] } });
  const copy = C.duplicatePage(s, p.id);
  assert.equal(copy.board.items[0].tx, 'hi');
  copy.board.items[0].tx = 'changed';
  assert.equal(p.board.items[0].tx, 'hi');
});

test('search, stats and markdown understand the new content', () => {
  const s = C.defaultState();
  const t = C.newBlock('table');
  t.data.rows = [['Name', 'Role'], ['Layla', 'Designer']];
  const db = C.newBlock('database');
  db.data.rows.push({ id: 'r1', c: { c1: 'Quarterly review', c2: 'To do' } });
  C.createPage(s, null, { title: 'Docs', blocks: [t, db] });
  const b = C.createPage(s, null, { title: 'Wall', kind: 'board', board: { items: [{ id: 'a', t: 'sticky', x: 0, y: 0, w: 50, h: 50, tx: 'Zebra stripes' }] } });
  assert.equal(C.search(s, 'layla').length, 1);
  assert.equal(C.search(s, 'quarterly').length, 1);
  assert.equal(C.search(s, 'zebra')[0].page.id, b.id);
  assert.ok(C.pageText(b).includes('Zebra stripes'));
  const md = C.blocksToMarkdown([t, db], () => '', 'Page');
  assert.match(md, /\| Name \| Role \|/);
  assert.match(md, /\| Layla \| Designer \|/);
  assert.match(md, /Quarterly review/);
  assert.ok(C.stats([t, db]).words > 4);
});

test('formulas: chains, functions, errors and circular references', () => {
  const rows = [['1', '2'], ['=A1+B1*2', '=SUM(A1:B1)'], ['=C9', 'text']];
  assert.equal(C.evalFormula(rows, '=A2+B2'), 8);
  assert.equal(C.evalFormula(rows, '=AVG(A1:B1)'), 1.5);
  assert.equal(C.evalFormula(rows, '=-(A1+2)/2'), -1.5);
  assert.ok(Number.isNaN(C.evalFormula(rows, '=1/0')));
  assert.ok(Number.isNaN(C.evalFormula(rows, '=alert(1)')));
  assert.ok(Number.isNaN(C.evalFormula([['=B1', '=A1']], '=A1')));
  const nasty = Array.from({ length: 200 }, () => Array(20).fill('=SUM(A1:T200)'));
  assert.ok(Number.isNaN(C.evalFormula(nasty, nasty[0][0])));
});

test('wiki links, backlinks, tags and graph', () => {
  const s = C.defaultState();
  const a = C.createPage(s, null, { title: 'Alpha', blocks: [C.newBlock('text', { html: 'see [[beta|the second]] #Idea' })] });
  const b = C.createPage(s, null, { title: 'Beta', blocks: [C.newBlock('text', { html: 'alpha is here #idea #فكرة' })] });
  assert.deepEqual(C.linksFrom(s, a.id), [b.id]);
  assert.deepEqual(C.backlinks(s, b.id).map((x) => x.page.id), [a.id]);
  assert.deepEqual(C.unlinkedMentions(s, a.id).map((p) => p.id), [b.id]);
  assert.deepEqual(C.tagIndex(s).map((x) => [x.tag, x.pages.length]), [['idea', 2], ['فكرة', 1]]);
  assert.deepEqual(C.graph(s).edges, [[a.id, b.id]]);
  C.trashPage(s, a.id);
  assert.equal(C.backlinks(s, b.id).length, 0);
});

test('lessons order, page fields and video links', () => {
  const s = C.defaultState();
  const course = C.createPage(s, null, { title: 'Course' });
  const one = C.createPage(s, course.id, { title: '1' });
  const two = C.createPage(s, course.id, { title: '2' });
  assert.deepEqual(C.lessons(s, two.id).map((p) => p.id), [course.id, one.id, two.id]);
  Object.assign(one, { done: true, pub: 'abcdefghijklmnop', props: [{ k: 'Status', v: '#draft' }, null] });
  Object.assign(two, { done: 'yes', pub: '../x' });
  const out = roundTrip(s).pages;
  assert.equal(out[one.id].done, true);
  assert.equal(out[one.id].pub, 'abcdefghijklmnop');
  assert.deepEqual(out[one.id].props, [{ k: 'Status', v: '#draft' }]);
  assert.equal('done' in out[two.id] || 'pub' in out[two.id], false);
  assert.equal(C.videoEmbed('https://evil.test/embed/dQw4w9WgXcQ'), '');
  assert.equal(C.videoEmbed('https://www.youtube.com/watch?t=3&v=dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  assert.equal(C.markdownToBlocks('$$\nx^2\n$$')[0].data.tex, 'x^2');
});
