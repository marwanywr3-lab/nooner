import test from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import C from '../public/js/core.js';
import A from '../public/js/actions.js';
import syncLib from '../public/js/sync.js';
import { handlePush, SyncRoom } from '../worker/index.js';
import { PushBox, cleanSub } from '../worker/push.js';

function store() {
  const data = new Map();
  return { data, at: null, get: async (k) => data.get(k), put: async (k, v) => { data.set(k, v); }, delete: async (k) => data.delete(k), async setAlarm(t) { this.at = t; }, async deleteAlarm() { this.at = null; } };
}
const device = (n = 'a') => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: createECDH('prime256v1').generateKeys('base64url'), auth: randomBytes(16).toString('base64url') } });

test('المنبّه يرسل المستحق مرة واحدة ثم يضبط التالي ويحذف الأجهزة الميتة', async () => {
  const s = store(), sent = [];
  let now = 1000000000000;
  const box = () => new PushBox(s, { now: () => now, fetchImpl: async (url, init) => { sent.push([url, init]); return new Response(null, { status: url.endsWith('dead') ? 410 : 201 }); } });
  const item = (id, at) => ({ id, at, title: 'T ' + id, page: 'p1' });
  assert.equal((await box().handle({ op: 'set', sub: device('dead'), items: [] }))[0], 200);
  const [, r] = await box().handle({ op: 'set', sub: device('live'), items: [item('b', now + 9e6), item('a', now + 60000), item('old', now - 9e6), { id: 'x' }] });
  assert.equal(r.n, 2);
  assert.equal(s.at, now + 60000);
  now += 60000;
  await box().alarm();
  assert.equal(sent.length, 2);
  assert.equal(sent[0][1].headers['Content-Encoding'], 'aes128gcm');
  assert.ok(!Buffer.from(sent[0][1].body).includes('T a'));
  assert.deepEqual(s.data.get('subs').map((x) => x.endpoint.split('/').pop()), ['live']);
  assert.equal(s.at, 1000000000000 + 9e6);
  await box().alarm();
  assert.equal(sent.length, 2);
  now += 9e7;
  await box().alarm();
  assert.equal(sent.length, 2, 'تذكير فات من يوم لا يُرسل');
  assert.equal(s.at, null);
});

test('لا يقبل عناوين خارج خوادم الإشعارات', () => {
  const d = device();
  assert.ok(cleanSub(d));
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/', 'nope']) assert.equal(cleanSub({ ...d, endpoint }), null);
  assert.equal(cleanSub({ ...d, keys: { p256dh: 'AA', auth: 'AA' } }), null);
});

test('الخادم يطلب تسجيل الدخول ويعزل غرفة كل مستخدم', async () => {
  const rooms = new Map();
  const opts = { verify: async (t) => { if (!/^[ab]$/.test(t)) throw new Error(); return { sub: 'user_' + t }; }, parties: ['https://n.example'], rooms: (n) => { if (!rooms.has(n)) rooms.set(n, new SyncRoom({ storage: store() })); return rooms.get(n); } };
  const call = (token, body, origin) => handlePush(new Request('https://s/api/push', { method: 'POST', headers: { Authorization: 'Bearer ' + token, ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) }), opts);
  assert.equal((await call('', { op: 'key' })).status, 401);
  assert.equal((await call('a', { op: 'key' }, 'https://bad')).status, 403);
  const a = await (await call('a', { op: 'key' })).json(), again = await (await call('a', { op: 'key' })).json(), b = await (await call('b', { op: 'key' })).json();
  assert.equal(a.key, again.key);
  assert.notEqual(a.key, b.key);
  assert.deepEqual([...rooms.keys()], ['push:user_a', 'push:user_b']);
  assert.equal((await call('a', { op: 'nope' })).status, 400);
  assert.equal((await call('a', { op: 'test', endpoint: 'x' })).status, 404);
});

test('المحتوى المفتوح من صفحة مقفلة لا يخرج أبدًا', () => {
  const s = C.defaultState();
  const p = C.createPage(s, null, { title: 'Diary', blocks: [C.newBlock('text', { html: 'top secret' })] });
  p.props = [{ k: 'a', v: 'top secret' }]; p.ink = [{ t: 'pen', c: '#ffffff', w: 2, p: [[1, 1]] }];
  p.lock = { s: 'c2FsdA==', i: 'aXY=', c: 'Y2lwaGVy', n: 600000 };
  assert.ok(!JSON.stringify(C.sealed(s)).includes('top secret'));
  assert.equal(p.blocks[0].html, 'top secret', 'النسخة في الذاكرة لا تتغير');
  assert.ok(!A.context(s, 50000).text.includes('Diary'));
  assert.ok(!JSON.stringify(C.duplicatePage(s, p.id)).includes('top secret'));
  const n = C.normalize(JSON.parse(JSON.stringify(s)));
  assert.ok(!JSON.stringify(n).includes('top secret'));
  assert.deepEqual(n.pages[p.id].lock, p.lock);
  const lost = { pages: { a: { updatedAt: 5 } }, order: ['a'] }, good = { pages: { a: { updatedAt: 5, lock: p.lock } }, order: ['a'] };
  assert.ok(syncLib.merge(lost, good).pages.a.lock && syncLib.merge(good, lost).pages.a.lock);
});
