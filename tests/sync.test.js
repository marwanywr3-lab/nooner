import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createSyncServer } from '../sync-server.js';
import syncLib from '../public/js/sync.js';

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

test('خادم المزامنة: يرفض بلا رمز، ويحفظ ويكشف التعارض', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'nooner-sync-'));
  const verify = async (token) => {
    if (token !== 'good') throw new Error('bad token');
    return { sub: 'user_abc123' };
  };
  const server = createSyncServer({ secretKey: 'sk_test', dataDir: dir, verify, authorizedParties: ['https://nooner.example'] });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/state`;
  const auth = { Authorization: 'Bearer good', 'Content-Type': 'application/json' };
  try {
    assert.equal((await fetch(base)).status, 401);
    assert.equal((await fetch(base, { headers: { Authorization: 'Bearer bad' } })).status, 401);
    assert.equal((await fetch(base, { headers: auth })).status, 200);

    const put1 = await fetch(base, { method: 'PUT', headers: auth, body: JSON.stringify({ state: { pages: {} }, baseVersion: 0 }) });
    assert.equal(put1.status, 200);
    assert.equal((await put1.json()).version, 1);

    const stale = await fetch(base, { method: 'PUT', headers: auth, body: JSON.stringify({ state: { pages: { x: {} } }, baseVersion: 0 }) });
    assert.equal(stale.status, 409);
    const doc = await stale.json();
    assert.equal(doc.version, 1);
    assert.deepEqual(doc.state, { pages: {} });

    const bad = await fetch(base, { method: 'PUT', headers: auth, body: JSON.stringify({ state: [], baseVersion: 1 }) });
    assert.equal(bad.status, 400);

    const blocked = await fetch(base, { headers: { ...auth, Origin: 'https://evil.example' } });
    assert.equal(blocked.status, 403);
  } finally {
    server.closeAllConnections();
    server.close();
    await rm(dir, { recursive: true, force: true });
  }
});
