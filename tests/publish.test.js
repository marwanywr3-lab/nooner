import test from 'node:test';
import assert from 'node:assert/strict';
import { handlePublish, handlePublic, SyncRoom } from '../worker/index.js';

function storage() {
  const data = new Map();
  return { data, get: async (k) => data.get(k), put: async (k, v) => { assert.ok(JSON.stringify(v).length < 2e6); data.set(k, v); }, delete: async (k) => data.delete(k) };
}

function setup() {
  const stores = new Map(), made = new Map();
  const rooms = (name) => {
    if (!made.has(name)) { stores.set(name, storage()); made.set(name, new SyncRoom({ storage: stores.get(name) })); }
    return made.get(name);
  };
  const verify = async (token) => { if (!/^user_/.test(token)) throw new Error('bad'); return { sub: token }; };
  const opts = { verify, secretKey: 'x', parties: ['https://nooner.example'], rooms };
  const post = (user, body, origin = 'https://nooner.example') => handlePublish(new Request('https://w/api/publish', { method: 'POST', headers: { Authorization: 'Bearer ' + user, Origin: origin }, body: JSON.stringify(body) }), opts);
  const read = (slug) => handlePublic(new Request('https://w/api/public/' + slug), opts);
  return { post, read, stores };
}
const pages = [{ id: 'a', title: 'Hi', blocks: [] }];

test('publish, read, update and stop', async () => {
  const { post, read, stores } = setup();
  const { slug } = await (await post('user_a', { pages })).json();
  assert.match(slug, /^[a-z0-9]{16}$/);
  const res = await read(slug);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  const text = await res.text();
  assert.ok(!text.includes('user_a'));
  assert.equal(JSON.parse(text).pages[0].title, 'Hi');
  assert.equal((await post('user_a', { slug, pages: [{ id: 'a', title: 'New', blocks: [] }] })).status, 200);
  assert.equal((await (await read(slug)).json()).pages[0].title, 'New');
  assert.equal((await post('user_a', { slug, remove: true })).status, 200);
  assert.equal((await read(slug)).status, 404);
  assert.ok(!JSON.stringify([...stores.get('pub:' + slug).data]).includes('New'));
});

test('only the owner can change a published page', async () => {
  const { post, read } = setup();
  const { slug } = await (await post('user_a', { pages })).json();
  assert.equal((await post('user_b', { slug, pages })).status, 403);
  assert.equal((await post('user_b', { slug, remove: true })).status, 403);
  assert.equal((await post('nobody', { pages })).status, 401);
  assert.equal((await post('user_a', { pages }, 'https://evil.example')).status, 403);
  assert.equal((await post('user_a', { slug: 'user_a', pages })).status, 400);
  assert.equal((await post('user_a', { pages: [] })).status, 400);
  assert.equal((await read('user_a')).status, 404);
  assert.equal((await read(slug)).status, 200);
});

test('large documents are split, shrink cleanly, and old storage still loads', async () => {
  const store = storage();
  store.data.set('doc', { version: 4, state: { old: true } });
  const room = new SyncRoom({ storage: store });
  const get = async () => (await room.fetch(new Request('https://r/'))).json();
  const put = (baseVersion, state) => room.fetch(new Request('https://r/', { method: 'PUT', body: JSON.stringify({ baseVersion, state }) }));
  assert.deepEqual(await get(), { version: 4, state: { old: true } });
  const big = 'ن'.repeat(1600000);
  assert.equal((await put(4, { big })).status, 200);
  assert.equal(store.data.has('doc'), false);
  assert.equal((await get()).state.big, big);
  assert.equal((await put(4, {})).status, 409);
  assert.equal((await put(5, { small: 1 })).status, 200);
  assert.deepEqual(await get(), { version: 6, state: { small: 1 } });
  assert.deepEqual([...store.data.keys()].sort(), ['meta', 'part0']);
});
