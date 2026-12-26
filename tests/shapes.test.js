import test from 'node:test';
import assert from 'node:assert/strict';
import Shapes from '../public/js/shapes.js';

/* رسم يدوي مصطنع: نقاط على المسار مع رعشة ناعمة، وبذرة ثابتة كي تتكرر النتيجة. */
function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }; }
function hand(pts, seed, shake = 0.018) {
  const r = rng(seed), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), out = [];
  const ph = [r() * 6, r() * 6], f = 0.5 + r();
  let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const steps = Math.max(2, Math.round(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / 4));
    for (let k = i > 1 ? 1 : 0; k <= steps; k++, n++) {
      const t = k / steps;
      out.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t + Math.sin(n * 0.13 * f + ph[0]) * size * shake + (r() - 0.5), pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + Math.cos(n * 0.11 * f + ph[1]) * size * shake + (r() - 0.5)]);
    }
  }
  return out;
}
const ring = (cx, cy, a, b, from = 0, turns = 1.02) => Array.from({ length: 60 }, (_, i) => [cx + Math.cos(from + i / 59 * turns * 2 * Math.PI) * a, cy + Math.sin(from + i / 59 * turns * 2 * Math.PI) * b]);
const star = (cx, cy, r) => Array.from({ length: 11 }, (_, i) => { const k = i % 2 ? 0.42 : 1, t = -Math.PI / 2 + i * Math.PI / 5; return [cx + Math.cos(t) * r * k, cy + Math.sin(t) * r * k]; });
const penta = (cx, cy, r) => Array.from({ length: 6 }, (_, i) => { const t = -Math.PI / 2 + i * 4 * Math.PI / 5; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r]; });

const good = {
  line: [[[0, 0], [200, 30]]],
  ellipse: [ring(100, 100, 80, 80), ring(100, 100, 120, 60, 2), ring(50, 50, 40, 44, 4)],
  rect: [[[0, 0], [200, 4], [198, 120], [3, 118], [1, 5]], [[100, 100], [100, 200], [202, 200], [200, 98], [104, 101]]],
  triangle: [[[100, 0], [200, 160], [0, 158], [98, 4]], [[0, 0], [150, 40], [30, 170], [2, 5]]],
  diamond: [[[100, 0], [180, 90], [100, 180], [20, 92], [98, 4]]],
  star: [star(100, 100, 90), penta(100, 100, 90)],
  arrow: [[[0, 100], [200, 100], [165, 75], [200, 100], [165, 126]], [[0, 0], [150, 150], [150, 110], [150, 150], [110, 148]]]
};

for (const [type, list] of Object.entries(good)) {
  test(`يتعرف على: ${type}`, () => {
    let ok = 0, all = 0;
    const missed = [];
    list.forEach((pts, i) => { for (let seed = 1; seed <= 25; seed++) { const s = Shapes.detect([hand(pts, seed * 7 + i)]); all++; if (s && s.type === type) ok++; else missed.push((s && s.type) + '#' + i); } });
    assert.ok(ok / all >= 0.92, `${ok}/${all} ${missed.slice(0, 8)}`);
  });
}

test('سهم ومربع مرسومان بأكثر من خط', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const a = Shapes.detect([hand([[0, 100], [200, 100]], seed), hand([[170, 70], [200, 100], [168, 128]], seed + 1)]);
    assert.equal(a && a.type, 'arrow');
    assert.ok(a.b[0] > a.a[0], 'الرأس في الطرف الصحيح');
    const back = Shapes.detect([hand([[0, 100], [200, 100]], seed), hand([[30, 70], [0, 100], [32, 128]], seed + 1)]);
    assert.ok(back && back.b[0] < back.a[0], 'ينعكس الاتجاه إذا كان الرأس عند البداية');
    const r = Shapes.detect([hand([[0, 0], [150, 0]], seed), hand([[150, 3], [150, 110]], seed + 1), hand([[0, 4], [0, 108]], seed + 2), hand([[2, 110], [148, 110]], seed + 3)]);
    assert.equal(r && r.type, 'rect');
  }
});

test('الحروف والخربشة ليست أشكالًا', () => {
  const m = [[0, 100], [0, 20], [6, 6], [22, 0], [38, 8], [42, 30], [42, 100], [42, 30], [50, 8], [66, 0], [82, 8], [86, 30], [86, 100]];
  const s = [[80, 10], [50, 0], [20, 12], [20, 40], [60, 60], [75, 85], [50, 105], [10, 95]];
  const v = [[0, 0], [40, 100], [80, 0]];
  const l = [[0, 0], [0, 120], [70, 120]];
  const seven = [[0, 0], [80, 0], [30, 120]];
  const spiral = Array.from({ length: 80 }, (_, i) => [100 + Math.cos(i / 6) * i, 100 + Math.sin(i / 6) * i]);
  for (const p of [m, s, v, l, seven, spiral]) for (let seed = 1; seed <= 15; seed++) assert.equal(Shapes.detect([hand(p, seed, 0.01)]), null);
  assert.equal(Shapes.detect([[[5, 5]]]), null);
  assert.equal(Shapes.detect([]), null);
});

test('الشكل المصحح يبقى مكانه وزواياه حادة', () => {
  const s = Shapes.detect([hand(good.rect[0], 3)]);
  assert.ok(s.up && Math.abs(s.w - 200) < 14 && Math.abs(s.h - 116) < 14 && Math.abs(s.x) < 9);
  const [p] = Shapes.toStrokes(s);
  assert.equal(p.length, 10);
  assert.deepEqual(p[0], p[1]);
  assert.deepEqual(p[0], p[9]);
  const l = Shapes.detect([hand([[0, 0], [300, 12]], 2)]);
  assert.equal(l.a[1], l.b[1], 'شبه الأفقي يستقيم');
  const c = Shapes.detect([hand(ring(100, 100, 80, 76), 2)]);
  assert.equal(c.w, c.h, 'شبه الدائرة تصير دائرة');
});

test('قلب مرسوم فعليًا بالماوس، وحروف M كبيرة ليست أشكالًا', () => {
  const heart = [[10,495],[4,485],[-29,457],[-58,425],[-76,402],[-99,366],[-99,332],[-84,308],[-60,288],[-35,277],[-3,271],[4,273],[11,294],[13,342],[25,385],[25,355],[29,340],[42,320],[68,309],[134,296],[146,295],[152,303],[154,355],[149,377],[141,389],[109,420],[26,467],[22,488],[16,493]];
  const neat = Array.from({ length: 50 }, (_, i) => { const g = i * Math.PI / 24.5; return [100 + 90 * Math.sin(g) ** 3, 100 - 5.6 * (13 * Math.cos(g) - 5 * Math.cos(2 * g) - 2 * Math.cos(3 * g) - Math.cos(4 * g))]; });
  for (let seed = 1; seed <= 20; seed++) for (const h of [heart, neat]) { const s = Shapes.detect([hand(h, seed, 0.008)]); assert.equal(s && s.type, 'heart'); }
  const s = Shapes.detect([hand(heart, 1, 0)]), b = Shapes.box(Shapes.toStrokes(s)[0]);
  assert.ok(Math.abs(b.w - s.w) < 2 && Math.abs(b.h - s.h) < 4 && Math.abs(b.y - s.y) < 3, 'القلب المرتب بنفس الحجم والمكان');
  for (const m of [[[65,301],[70,280],[85,241],[101,154],[177,343],[193,268],[203,242],[216,218],[236,191],[256,172],[264,184],[299,272],[324,326]], [[292,455],[288,447],[288,427],[303,362],[317,324],[328,303],[332,302],[353,328],[394,392],[409,421],[424,464],[426,402],[446,304],[451,290],[479,349],[535,442]]]) for (let seed = 1; seed <= 20; seed++) assert.equal(Shapes.detect([hand(m, seed, 0.008)]), null);
});
