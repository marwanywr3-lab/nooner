import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import G from '../public/js/gate.js';

function store(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => m.delete(k), setItem: (k, v) => { m.set(k, String(v)); }, all: () => Object.fromEntries(m) };
}

test('pages written without an account go to the first account that signs in', () => {
  const s = store({ 'nooner.v1': 'mine' });
  G.claim(s, 'user_a');
  assert.equal(s.getItem('nooner.v1'), 'mine');
  assert.equal(s.getItem(G.IN), '1');
  assert.ok(G.owned(s, 'user_a'));
});

test('a second account never sees the first one\'s data, and the first gets it back', () => {
  const s = store({ 'nooner.v1': 'A pages', 'nooner.lina.v2': 'A chats', 'nooner.weight.v1': 'bold' });
  G.claim(s, 'user_a'); G.leave(s);
  assert.equal(s.getItem(G.IN), null);
  G.claim(s, 'user_b');
  assert.equal(s.getItem('nooner.v1'), null);
  assert.equal(s.getItem('nooner.lina.v2'), null);
  assert.equal(s.getItem('nooner.weight.v1'), 'bold');
  s.setItem('nooner.v1', 'B pages');
  G.claim(s, 'user_a');
  assert.equal(s.getItem('nooner.v1'), 'A pages');
  assert.equal(s.getItem('nooner.lina.v2'), 'A chats');
  assert.equal(s.getItem('nooner.v1@user_b'), 'B pages');
});

test('the same account signing in again changes nothing', () => {
  const s = store({ 'nooner.v1': 'x' });
  G.claim(s, 'user_a'); G.leave(s); G.claim(s, 'user_a');
  assert.deepEqual(s.all(), { 'nooner.v1': 'x', [G.OWNER]: 'user_a', [G.IN]: '1' });
});

test('a full disk does not lose pages', () => {
  const s = store({ 'nooner.v1': 'pages', [G.OWNER]: 'user_a' }), set = s.setItem;
  s.setItem = (k, v) => { if (k.includes('@')) throw new Error('quota'); set(k, v); };
  assert.throws(() => G.claim(s, 'user_b'));
  assert.equal(s.getItem('nooner.v1'), 'pages');
  assert.equal(s.getItem(G.OWNER), 'user_a');
  assert.equal(s.getItem(G.IN), null);
});

test('every file the pages and the offline cache name exists, with matching versions', () => {
  const pub = new URL('../public/', import.meta.url);
  const cached = [...readFileSync(new URL('sw.js', pub), 'utf8').match(/const FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const names = cached.slice();
  for (const page of ['index.html', 'welcome.html', 'privacy.html', 'terms.html']) {
    const html = readFileSync(new URL(page, pub), 'utf8');
    for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) { names.push(m[1]); if (/\.(js|css)\?/.test(m[1])) assert.ok(cached.includes(m[1]), page + ' ' + m[1]); }
    for (const m of html.matchAll(/data-shot="(\w+)"/g)) names.push(`shots/en-${m[1]}.webp`, `shots/ar-${m[1]}.webp`);
    assert.equal((html.match(/<\w+[^>]* ?class="en"/g) || []).length, (html.match(/<\w+[^>]* ?class="ar"/g) || []).length, page);
  }
  for (const n of names) assert.ok(existsSync(new URL(n.split('?')[0], pub)), n);
});
