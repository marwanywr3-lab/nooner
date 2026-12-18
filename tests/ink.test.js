import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';

function stateWithInk(ink) {
  const s = C.defaultState();
  const page = C.createPage(s, null, { title: 'رسم' });
  if (ink !== undefined) page.ink = ink;
  return { s, id: page.id };
}

test('normalize keeps valid strokes, including brush widths', () => {
  const ink = [
    { t: 'pen', c: '#ff0000', w: 3, p: [[1, 2], [3, 4]] },
    { t: 'brush', c: '#00ff00', w: 5, p: [[1, 2, 4], [3, 4, 6]] }
  ];
  const { s, id } = stateWithInk(ink);
  const out = C.normalize(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(out.pages[id].ink, ink);
});

test('pages without drawing have no ink field', () => {
  const { s, id } = stateWithInk();
  assert.equal('ink' in C.normalize(JSON.parse(JSON.stringify(s))).pages[id], false);
});

test('normalize drops bad strokes and repairs unknown tool, bad color and width', () => {
  const { s, id } = stateWithInk([
    null, 'x', { p: 'nope' }, { t: 'pen', c: '#fff', w: 2, p: [] },
    { t: 'pen', c: '#fff', w: 2, p: [['a', 1], [5, NaN]] },
    { t: 'laser', c: 'red; background:url(x)', w: 9999, p: [[1, 1], [2, 2]] }
  ]);
  const ink = C.normalize(JSON.parse(JSON.stringify(s))).pages[id].ink;
  assert.equal(ink.length, 1);
  assert.equal(ink[0].t, 'pen');
  assert.equal(ink[0].c, '#f0efed');
  assert.equal(ink[0].w, 60);
});

test('normalize caps stroke and point counts', () => {
  const many = Array.from({ length: 3100 }, () => ({ t: 'pen', c: '#ffffff', w: 2, p: [[0, 0], [1, 1]] }));
  const { s, id } = stateWithInk(many);
  assert.equal(C.normalize(JSON.parse(JSON.stringify(s))).pages[id].ink.length, 3000);
  const longStroke = [{ t: 'pen', c: '#ffffff', w: 2, p: Array.from({ length: 6000 }, (_, i) => [i, i]) }];
  const b = stateWithInk(longStroke);
  assert.equal(C.normalize(JSON.parse(JSON.stringify(b.s))).pages[b.id].ink[0].p.length, 5000);
});

test('duplicating a page copies its drawing independently', () => {
  const { s, id } = stateWithInk([{ t: 'pen', c: '#ffffff', w: 2, p: [[1, 1], [2, 2]] }]);
  const copy = C.duplicatePage(s, id);
  assert.deepEqual(copy.ink, s.pages[id].ink);
  copy.ink[0].p.push([9, 9]);
  assert.equal(s.pages[id].ink[0].p.length, 2);
});
