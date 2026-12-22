import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../public/js/core.js';
import P from '../public/js/plan.js';
import syncLib from '../public/js/sync.js';
import { SyncRoom } from '../worker/index.js';

function setup(expiresAt) {
  const s = C.defaultState();
  const home = C.createPage(s, null, { title: 'home' });
  const temp = C.createPage(s, home.id, { title: 'temp', expiresAt, blocks: C.markdownToBlocks('- [ ] call @due(2030-01-03 10:00)') });
  home.blocks = [C.newBlock('page', { pageId: temp.id })];
  const child = C.createPage(s, temp.id, { title: 'child' });
  s.currentId = temp.id; s.tabs = [temp.id];
  return { s, home, temp, child };
}
const reload = (s) => C.normalize(JSON.parse(JSON.stringify(s)));

test('المنتهية تُحذف نهائيًا وتبقى صفحاتها الفرعية', () => {
  const { s, home, temp, child } = setup(Date.now() - 1);
  const n = reload(s);
  assert.ok(!n.pages[temp.id]);
  assert.ok(!n.order.includes(temp.id));
  assert.equal(n.pages[child.id].parentId, home.id);
  assert.equal(n.pages[home.id].blocks[0].type, 'text');
  assert.equal(n.currentId, null);
  assert.deepEqual(n.tabs, []);
});

test('غير المنتهية تبقى بمدتها، ولا تذكير بعد موعد حذفها', () => {
  const until = Date.now() + 86400000;
  const { s, temp } = setup(until);
  assert.equal(reload(s).pages[temp.id].expiresAt, until);
  const now = +new Date(2030, 0, 1);
  temp.expiresAt = +new Date(2030, 0, 5);
  assert.equal(P.reminders(s, now).length, 1);
  temp.expiresAt = +new Date(2030, 0, 2);
  assert.equal(P.reminders(s, now).length, 0);
  assert.deepEqual(C.purgeExpired(s, +new Date(2030, 0, 1)), []);
  assert.deepEqual(C.purgeExpired(s, temp.expiresAt), [temp.id]);
});

test('جهاز بنسخة قديمة لا يمحو المدة', () => {
  const lost = { pages: { a: { updatedAt: 5 } }, order: ['a'] }, good = { pages: { a: { updatedAt: 5, expiresAt: 9 } }, order: ['a'] };
  assert.equal(syncLib.merge(lost, good).pages.a.expiresAt, 9);
  assert.equal(syncLib.merge(good, lost).pages.a.expiresAt, 9);
  assert.equal(syncLib.merge(good, { pages: { a: { updatedAt: 6 } }, order: ['a'] }).pages.a.expiresAt, undefined);
});

test('الخادم يحذف المنتهية بالمنبّه ويضبط التالي', async () => {
  const data = new Map();
  const storage = { at: null, get: async (k) => data.get(k), put: async (k, v) => { data.set(k, v); }, delete: async (k) => data.delete(k), async setAlarm(t) { this.at = t; } };
  const room = new SyncRoom({ storage });
  const soon = Date.now() + 3600000;
  const state = { pages: { a: { expiresAt: soon - 1000, parentId: null, title: 'secret' }, b: { expiresAt: soon, parentId: 'a' }, c: {} }, order: ['a', 'b', 'c'] };
  await room.fetch(new Request('https://room/state', { method: 'PUT', body: JSON.stringify({ state, baseVersion: 0 }) }));
  await room.expire(soon - 500);
  const after = await room.load();
  assert.equal(after.version, 2);
  assert.deepEqual(after.state.order, ['b', 'c']);
  assert.equal(after.state.pages.b.parentId, null);
  assert.ok(!JSON.stringify([...data.values()]).includes('secret'));
  assert.equal(storage.at, soon);
});

test('الخادم لا يقبل إسقاط المدة ولا عودة ما انتهى من تطبيق قديم', async () => {
  const data = new Map();
  const storage = { get: async (k) => data.get(k), put: async (k, v) => { data.set(k, v); }, delete: async (k) => data.delete(k), async setAlarm() {} };
  const room = new SyncRoom({ storage });
  const send = async (pages) => {
    const { version } = await room.load();
    const res = await room.fetch(new Request('https://room/state', { method: 'PUT', body: JSON.stringify({ state: { pages, order: Object.keys(pages) }, baseVersion: version }) }));
    return res.json();
  };
  const soon = Date.now() + 3600000;
  await send({ a: { updatedAt: 5, expiresAt: soon }, b: { updatedAt: 1, expiresAt: 1 } });
  assert.deepEqual((await room.load()).state.order, ['a']);
  await send({ a: { updatedAt: 5 } });
  assert.equal((await room.load()).state.pages.a.expiresAt, soon);
  const back = await send({ a: { updatedAt: 5 }, b: { updatedAt: 1 } });
  assert.deepEqual(back.expired, ['b']);
  assert.deepEqual((await room.load()).state.order, ['a']);
  await send({ a: { updatedAt: 6 } });
  assert.equal((await room.load()).state.pages.a.expiresAt, undefined);
});
