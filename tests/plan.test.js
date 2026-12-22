import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';
import P from '../public/js/plan.js';

const now = new Date(2026, 11, 22, 10, 0); /* الثلاثاء */
const parse = (s) => P.parse(s, now);

test('يفهم الموعد المكتوب بالعربي والإنجليزي', () => {
  assert.deepEqual(parse('اجتماع الفريق كل أحد الساعة 5'), { rep: 'week', due: '2026-12-27', time: '17:00', text: 'اجتماع الفريق' });
  assert.deepEqual(parse('بكرة أكلم سارة'), { due: '2026-12-23', text: 'أكلم سارة' });
  assert.deepEqual(parse('أسلّم المشروع بعد بكرة'), { due: '2026-12-24', text: 'أسلم المشروع' });
  assert.deepEqual(parse('call Sara tomorrow at 5:30pm'), { due: '2026-12-23', time: '17:30', text: 'call Sara' });
  assert.deepEqual(parse('pay rent every month'), { rep: 'month', due: '2026-12-22', text: 'pay rent' });
  assert.deepEqual(parse('تقرير يوم الثلاثاء'), { due: '2026-12-29', text: 'تقرير' });
  assert.deepEqual(parse('gym 9am'), { due: '2026-12-23', time: '09:00', text: 'gym' });
  assert.deepEqual(parse('الساعة ١١ ص موعد الطبيب'), { time: '11:00', due: '2026-12-22', text: 'موعد الطبيب' });
});

test('لا يقص كلمة من وسط الجملة ولا يقبل تاريخًا خاطئًا', () => {
  for (const s of ['ملخص اليوم الدراسي', 'read every page', 'Meet Monday Corp people', 'اشتري كل شي', 'x 2026-02-31', 'at 99', '']) assert.deepEqual(parse(s), { text: s });
  assert.equal(parse('بكرة').text, 'بكرة');
});

test('التكرار ينتقل للموعد التالي بعد اليوم ولا ينزلق آخر الشهر', () => {
  assert.equal(P.next('2026-12-01', 'week', '2026-12-22'), '2026-12-29');
  assert.equal(P.next('2026-12-22', 'day', '2026-12-22'), '2026-12-23');
  assert.equal(P.next('2024-02-29', 'year', '2026-12-22', 29), '2027-02-28');
  const b = C.newBlock('todo', { html: 'rent', due: '2027-01-31', rep: 'month' });
  assert.equal(P.complete(b, '2027-01-31'), '2027-02-28');
  assert.equal(b.checked, false);
  const kept = C.normalize({ pages: { a: { blocks: [b] } } }).pages.a.blocks[0];
  assert.equal(P.complete(kept, '2027-02-28'), '2027-03-31');
  const once = C.newBlock('todo', { due: '2027-01-31' });
  assert.equal(P.complete(once, '2027-01-31'), null);
  assert.equal(once.checked, true);
});

test('الموعد يبقى بعد الحفظ وفي Markdown', () => {
  const [b] = C.markdownToBlocks('- [ ] pay @due(2026-12-25 9:05 monthly)');
  assert.deepEqual([b.html, b.due, b.time, b.rep], ['pay', '2026-12-25', '09:05', 'month']);
  assert.equal(C.blocksToMarkdown([b]), '- [ ] pay @due(2026-12-25 09:05 monthly)');
  assert.equal(C.markdownToBlocks('- [ ] pay @due(2026-02-31)')[0].due, undefined);
  assert.deepEqual(C.markdownToBlocks('- pay @due(2026-12-25)\n- plain\n1. two @due(2026-12-26 14:00)').map((x) => [x.type, x.html, x.due]), [['todo', 'pay', '2026-12-25'], ['bullet', 'plain', undefined], ['todo', 'two', '2026-12-26']]);
  const n = C.normalize({ pages: { a: { blocks: [{ type: 'todo', due: '<b>', time: '9', rep: 'x' }, { type: 'text', due: '2026-12-25' }] } } }).pages.a.blocks;
  assert.ok(!('due' in n[0]) && !('time' in n[0]) && !('due' in n[1]));
});

test('صفحة يومي تجمع من كل الصفحات وتتجاهل المنجز والمحذوف والمقفل', () => {
  const s = C.defaultState();
  C.createPage(s, null, { title: 'A', blocks: C.markdownToBlocks('- [ ] late @due(2026-12-20)\n- [ ] now @due(2026-12-22 15:00)\n- [ ] first @due(2026-12-22 08:00)\n- [x] old @due(2026-12-22)\n- [ ] soon @due(2026-12-25)\n- [ ] far @due(2027-05-01)\n- [ ] free') });
  const db = C.newBlock('database', { data: C.cleanData('database', { view: 'table', cols: [{ id: 'n', n: 'Name', t: 'text' }, { id: 's', n: 'Status', t: 'select', o: ['Todo', 'Done'] }, { id: 'd', n: 'Due', t: 'date' }], rows: [{ id: 'r1', c: { n: 'row', s: 'Todo', d: '2026-12-22' } }, { id: 'r2', c: { n: 'finished', s: 'Done', d: '2026-12-22' } }] }) });
  C.createPage(s, null, { title: 'DB', blocks: [db] });
  C.trashPage(s, C.createPage(s, null, { blocks: C.markdownToBlocks('- [ ] gone @due(2026-12-22)') }).id);
  const locked = C.createPage(s, null, { blocks: C.markdownToBlocks('- [ ] secret @due(2026-12-22)') });
  locked.lock = { s: 'AA==' };
  const g = P.agenda(s, '2026-12-22'), names = (k) => g[k].map((x) => x.text);
  assert.deepEqual([names('late'), names('today'), names('soon'), names('none')], [['late'], ['first', 'now', 'row'], ['soon'], ['free']]);
  assert.equal(P.finishRow(db.data, db.data.rows[0]), true);
  assert.ok(!P.agenda(s, '2026-12-22').today.some((x) => x.text === 'row'));
});

test('التذكيرات بالوقت المحلي والمتكررة تُفرد', () => {
  const s = C.defaultState();
  C.createPage(s, null, { blocks: C.markdownToBlocks('- [ ] once @due(2026-12-22 15:00)\n- [ ] past @due(2026-12-22 08:00)\n- [ ] allday @due(2026-12-23)\n- [ ] habit @due(2026-11-01 07:00 daily)\n- [ ] far @due(2027-12-01)') });
  const r = P.reminders(s, +now), at = (t) => r.filter((x) => x.title === t).map((x) => x.at);
  assert.deepEqual(at('once'), [+new Date(2026, 11, 22, 15)]);
  assert.deepEqual(at('allday'), [+new Date(2026, 11, 23, 9)]);
  assert.equal(at('past').length + at('far').length, 0);
  assert.equal(at('habit')[0], +new Date(2026, 11, 23, 7));
  assert.ok(at('habit').length >= 30);
  assert.equal(new Set(r.map((x) => x.id)).size, r.length);
});

test('الاستبدال في كل الصفحات يلمس النص فقط', () => {
  const s = C.defaultState();
  const a = C.createPage(s, null, { title: 'Amp plan', blocks: [C.newBlock('text', { html: 'Tom &amp; <a href="https://amp.dev/amp">amp</a> #work #workout' }), C.newBlock('table', { data: C.cleanData('table', { h: true, rows: [['amp', 'x'], ['1', '2']] }) })] });
  const l = C.createPage(s, null, { title: 'amp locked' }); l.lock = { s: 'x' };
  assert.deepEqual(C.replaceAll(s, 'amp', 'volt', true), { n: 3, pages: [a.id] });
  assert.equal(a.title, 'Amp plan');
  const saved = [];
  C.replaceAll(s, 'amp', '<b>$&', false, (p) => saved.push(p.title));
  assert.deepEqual(saved, ['Amp plan']);
  assert.equal(a.blocks[0].html, 'Tom &amp; <a href="https://amp.dev/amp">&lt;b&gt;$&amp;</a> #work #workout');
  assert.equal(a.blocks[1].data.rows[0][0], '<b>$&');
  C.replaceAll(s, '#work', 'job');
  assert.match(a.blocks[0].html, /#job #workout/);
  assert.equal(C.replaceAll(s, 'a.c', 'x').n, 0);
  assert.equal(C.replaceAll(s, ' ', 'x').n, 0);
});
