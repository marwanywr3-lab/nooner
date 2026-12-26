import test from 'node:test';
import assert from 'node:assert/strict';
import Correct from '../public/js/correct.js';

const seg = (key, x1, y1, x2, y2) => ({ key, p: Array.from({ length: 12 }, (_, i) => [x1 + (x2 - x1) * i / 11, y1 + (y2 - y1) * i / 11 + (i % 2) * 6]) });
const dot = (key, x, y) => ({ key, p: [[x, y]] });
const ring = (key, cx, cy, r) => ({ key, p: Array.from({ length: 40 }, (_, i) => [cx + Math.cos(i / 39 * 6.3) * r, cy + Math.sin(i / 39 * 6.3) * r]) });
const keys = (l) => l.map((s) => s.key).join('');

test('نقطة الحرف الأخيرة تجمع كلمتها ولا تجمع السطر اللي فوق', () => {
  const list = [seg('a', 0, 0, 40, 35), seg('b', 50, 0, 90, 35), seg('c', 0, 90, 40, 125), seg('d', 48, 90, 95, 125), dot('e', 20, 140)];
  assert.equal(keys(Correct.group(list, 'e')), 'cde');
  assert.equal(keys(Correct.group(list, 'b')), 'ab');
});

test('كلمة بعيدة على نفس السطر لا تدخل', () => {
  assert.equal(keys(Correct.group([seg('a', 0, 0, 40, 35), seg('b', 300, 0, 340, 35)], 'b')), 'b');
});

test('نفس النتيجة مع أي تكبير في اللوح', () => {
  const list = [seg('a', 0, 0, 40, 35), seg('b', 50, 0, 90, 35), dot('c', 60, 50)];
  for (const z of [0.25, 3]) {
    const scaled = list.map((s) => ({ key: s.key, p: s.p.map((q) => [q[0] / z, q[1] / z]) }));
    assert.equal(keys(Correct.group(scaled, 'c', 1 / z)), 'abc');
  }
});

test('القرار: شكل أو كتابة', () => {
  const big = ring('r', 100, 100, 50), near = ring('q', 230, 100, 50);
  assert.equal(Correct.decide([big, near], 'q', 1, true).shape.type, 'ellipse', 'شكل بجانب شكل');
  assert.equal(keys(Correct.decide([big, near], 'q', 1, true).list), 'q');
  const small = ring('o', 100, 100, 14);
  assert.equal(keys(Correct.decide([seg('a', 40, 85, 75, 115), small], 'o', 1, true).text), 'ao', 'حرف o بجانب حرف');
  assert.equal(Correct.decide([small], 'o', 1, false).shape.type, 'ellipse', 'الكتابة مطفية: أي دائرة شكل');
  assert.equal(Correct.decide([dot('d', 5, 5)], 'd', 1, true), null, 'نقطة وحيدة');
  assert.equal(Correct.decide([big], 'zz', 1, true), null);
});

test('النصوص متطابقة بين اللغتين', () => {
  assert.deepEqual(Object.keys(Correct.T.ar).sort(), Object.keys(Correct.T.en).sort());
});

test('ما انتهى تثبيته لا ينضم للرسمة التالية، إلا نقطة صغيرة', () => {
  const a = seg('a', 0, 0, 200, 180), b = seg('b', 220, 0, 420, 180), done = { a: true };
  assert.equal(keys(Correct.fresh([a, b], 'b', done)), 'b');
  assert.equal(keys(Correct.fresh([a, dot('c', 90, 200)], 'c', done)), 'ac');
  assert.equal(keys(Correct.fresh([a, b], 'b', {})), 'ab');
});
