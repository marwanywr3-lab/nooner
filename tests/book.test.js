import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';
import K from '../public/js/bookcore.js';
import syncLib from '../public/js/sync.js';

const pen = (p, extra) => ({ t: 'pen', c: '#1d1d1d', w: 2, p, ...extra });

test('الكتابة تُحفظ وتُقرأ بلا فقد يُرى', () => {
  const items = [
    pen([[10.04, 20.06], [11.2, 21.3], [9.9, 25]]), { t: 'brush', c: '#ff0000', w: 3, p: [[1, 2, 3.1], [4, 5, 2.2]] },
    { t: 'arrow', c: '#2563eb', w: 2, b: [1, 2, 3, 4] }, { t: 'text', c: '#1d1d1d', s: 16, x: 5, y: 6, bw: 200, v: 'مرحبا' },
    { t: 'image', x: 1, y: 2, iw: 30, ih: 40, src: 'data:image/png;base64,AAAA' }
  ];
  const out = K.decode(K.encode(items));
  assert.deepEqual(out[0].p, [[10, 20.1], [11.2, 21.3], [9.9, 25]]);
  assert.deepEqual(out.slice(1), items.slice(1));
  assert.equal(K.encode(out), K.encode(K.decode(K.encode(out))));
});

test('ما يأتي من الشبكة يُنظَّف', () => {
  const bad = [null, 5, { t: 'pen', q: 'x' }, { t: 'pen', q: [1e9, 1] }, { t: 'constructor', q: [1, 2] }, { t: 'text', v: '  ', x: 1, y: 1 }, { t: 'image', src: 'https://evil.example/x.png', x: 1, y: 1 }, { t: 'image', src: 'data:image/svg+xml;base64,AAAA', x: 1, y: 1 }, { t: 'rect', b: [1, 2, 'a', 3] }];
  assert.deepEqual(K.decode(JSON.stringify(bad)), []);
  assert.deepEqual(K.decode('not json'), []);
  assert.equal(K.decode(JSON.stringify([{ t: 'pen', c: 'red;x', w: 900, q: [10, 10] }]))[0].c, '#1d1d1d');
});

test('الممحاة: الخط كامل، أو الجزء الملموس فقط', () => {
  const line = pen([[0, 0], [50, 0], [100, 0]]), text = { t: 'text', c: '#1d1d1d', s: 16, x: 40, y: -5, bw: 50, v: 'a' };
  assert.deepEqual(K.erase([line, text], 50, 0, 5, false), [text]);
  const cut = K.erase([line], 50, 0, 5, true);
  assert.equal(cut.length, 2);
  assert.ok(K.box(cut[0])[2] < 45 && K.box(cut[1])[0] > 55);
  const same = [line];
  assert.equal(K.erase(same, 50, 60, 5, true), same);
});

test('التحديد يأخذ ما نصفه داخل الحلقة، والنقل والتكبير صحيحان', () => {
  const ring = [[-5, -5], [25, -5], [25, 25], [-5, 25]];
  assert.deepEqual(K.lasso([pen([[0, 0], [20, 20]]), pen([[20, 20], [90, 90], [99, 99]]), { t: 'rect', c: '#1d1d1d', w: 1, b: [0, 0, 10, 10] }], ring), [0, 2]);
  assert.deepEqual(K.move(pen([[10, 10], [20, 20]]), 0, 0, 2, 10, 10), pen([[10, 10], [30, 30]], { w: 4 }));
  assert.deepEqual(K.snap(0, 0, 100, 3), [0, 0, 100, 0]);
  assert.deepEqual(K.snap(0, 0, 60, 50), [0, 0, 60, 50]);
});

test('البحث يفهم أشكال الحروف العربية في ملفات PDF', () => {
  assert.equal(K.fold('\ufee3\ufeae\ufea3\ufe92\ufe8e'), 'مرحبا');
  assert.equal(K.fold('الإدارةُ'), K.fold('الاداره'));
});

test('سطر عربي مخزّن بالمقلوب يُقرأ صحيحًا، وتُعرف أماكن الكلمة', () => {
  let x = 10;
  /* كما يخزنها المتصفح: من اليسار لليمين، وداخلها كلمة إنجليزية */
  const row = ['ﺔ', 'ﺒ', 'ﻌ', 'ﻟ', ' ', 'Good', ' ', 'Notes', ' ', 'ﺎ', 'ﺑ'].map((s) => { const w = s.length * 5, it = { s, b: [x, 0, x + w, 10] }; x += w; return it; });
  const page = K.readable([...row, { s: 'next line', b: [10, 20, 60, 30] }]);
  assert.equal(page.text, 'با good notes لعبه next line ');
  assert.deepEqual(K.findIn(page, K.fold('لعبة')).map((b) => b[0]), [25, 20, 15, 10]);
  assert.deepEqual(K.findIn(page, 'line')[0], [10 + 50 * 5 / 9, 20, 60, 30]);
});

test('ترتيب الدفتر يُنظَّف ويبقى بعد الحفظ والتكرار والدمج', () => {
  const s = C.defaultState();
  const p = C.createPage(s, null, { title: 'x', kind: 'book', book: { f: [{ id: 'f1', n: 'a', p: 2 }, { id: '../x', n: 'b' }], s: [{ id: 's1', w: 600, h: 800, f: 'f1', n: 2, m: true }, { id: 's1', w: 1, h: 1 }, { id: 's2', w: 595, h: 842, k: 'evil' }, { id: 's3', f: 'nope', n: 1 }] } });
  assert.deepEqual(p.book.f, [{ id: 'f1', n: 'a', p: 2 }]);
  assert.deepEqual(p.book.s.map((x) => [x.id, x.f || x.k]), [['s1', 'f1'], ['s2', 'blank'], ['s3', 'blank']]);
  assert.deepEqual(C.normalize(JSON.parse(JSON.stringify(s))).pages[p.id].book, p.book);
  const copy = C.duplicatePage(s, p.id);
  assert.deepEqual(copy.book.s.map((x) => x.o), ['s1', 's2', 's3']);
  assert.ok(copy.book.s.every((x) => !['s1', 's2', 's3'].includes(x.id)));
  assert.equal('book' in C.createPage(s, null, {}), false);
});

test('الدفاتر تبقى على جهازها: لا تُرفع، ولا تضيع عند المزامنة', () => {
  const book = { f: [], s: [{ id: 's1', w: 595, h: 842, k: 'lined' }] };
  const mine = { pages: { a: { updatedAt: 1, title: 'a' }, b: { updatedAt: 2, book } }, order: ['b', 'a'], tabs: ['b', 'a'], currentId: 'b', flags: {} };
  const sent = syncLib.shared(mine);
  assert.deepEqual([Object.keys(sent.pages), sent.order, sent.tabs, sent.currentId], [['a'], ['a'], ['a'], 'a']);
  assert.ok(mine.pages.b && mine.order.length === 2);
  const back = syncLib.merge(mine, { pages: { a: { updatedAt: 9, title: 'new' } }, order: ['a'] });
  assert.equal(back.pages.a.title, 'new');
  assert.deepEqual(back.pages.b.book, book);
  assert.equal(back.currentId, 'b');
  const plain = { pages: { a: {} }, order: ['a'] };
  assert.equal(syncLib.shared(plain), plain);
});
