import test from 'node:test';
import assert from 'node:assert/strict';
import syncLib from '../public/js/sync.js';
import { handleSync, SyncRoom } from '../worker/index.js';

const { merge } = syncLib;

test('الدمج يأخذ الصفحة الأحدث ويتحد مع قائمة الصفحات', () => {
  const local = { pages: { a: { updatedAt: 5, title: 'local' }, b: { updatedAt: 1, title: 'old' } }, order: ['a', 'b'], currentId: 'a', tabs: ['a', 'b'], flags: { backedUp: true } };
  const remote = { pages: { a: { updatedAt: 3, title: 'remote' }, b: { updatedAt: 9, title: 'newer' }, c: { updatedAt: 2, title: 'c' } }, order: ['c', 'b', 'a'], currentId: 'c', tabs: [], flags: { hideStart: true } };
  const out = merge(local, remote);
  assert.equal(out.pages.a.title, 'local');
  assert.equal(out.pages.b.title, 'newer');
  assert.equal(out.pages.c.title, 'c');
  assert.deepEqual(out.order, ['a', 'b', 'c']);
  assert.equal(out.currentId, 'a');
  assert.deepEqual(out.tabs, ['a', 'b']);
  assert.deepEqual(out.flags, { backedUp: true, hideStart: true });
});

test('الدمج لا يترك مؤشرًا لصفحة غير موجودة', () => {
  const out = merge({ pages: {}, order: [], currentId: 'gone' }, { pages: { x: { updatedAt: 1 } }, order: ['x'] });
  assert.equal(out.currentId, 'x');
});

/* تخزين وهمي يحاكي ctx.storage في Durable Object */
function memoryStorage() {
  const data = new Map();
  return { get: async (k) => data.get(k), put: async (k, v) => { data.set(k, v); }, delete: async (k) => data.delete(k), data };
}

test('خادم المزامنة: يرفض بلا رمز، ويحفظ ويكشف التعارض', async () => {
  const rooms = new Map();
  const roomFor = (userId) => {
    if (!rooms.has(userId)) rooms.set(userId, new SyncRoom({ storage: memoryStorage() }));
    return rooms.get(userId);
  };
  const verify = async (token) => {
    if (token !== 'good') throw new Error('bad token');
    return { sub: 'user_abc123' };
  };
  const opts = { verify, secretKey: 'sk_test', parties: ['https://nooner.example'], rooms: roomFor };
  const call = (path, init = {}) => handleSync(
    new Request(`https://sync.example${path}`, init), opts
  );
  const auth = { Authorization: 'Bearer good', 'Content-Type': 'application/json' };
  const put = (headers, body) => call('/api/state', { method: 'PUT', headers, body: JSON.stringify(body) });

  assert.equal((await call('/api/state')).status, 401);
  assert.equal((await call('/api/state', { headers: { Authorization: 'Bearer bad' } })).status, 401);
  assert.equal((await call('/api/state', { headers: auth })).status, 200);

  const first = await put(auth, { state: { pages: {} }, baseVersion: 0 });
  assert.equal(first.status, 200);
  assert.equal((await first.json()).version, 1);

  const stale = await put(auth, { state: { pages: { x: {} } }, baseVersion: 0 });
  assert.equal(stale.status, 409);
  const doc = await stale.json();
  assert.equal(doc.version, 1);
  assert.deepEqual(doc.state, { pages: {} });

  assert.equal((await put(auth, { state: [], baseVersion: 1 })).status, 400);
  assert.equal((await call('/api/state', { headers: { ...auth, Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call('/nope', { headers: auth })).status, 404);
});
