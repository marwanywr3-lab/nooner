import test from 'node:test';
import assert from 'node:assert/strict';
import { SyncRoom } from '../worker/index.js';
import { handleAi, AI_MODEL, DAILY_LIMIT, dayKey, recent } from '../worker/ai.js';

const ORIGIN = 'https://nooner.example';
const verify = async (token) => {
  if (!token.startsWith('good')) throw new Error('bad token');
  return { sub: 'user_abc' + token.slice(4) };
};
const say = (text) => ({ type: 'text', text });
const tool = (name, input) => ({ type: 'tool_use', id: 't', name, input });

/* مثل Durable Object الحقيقي: طلبات الغرفة الواحدة لا تتداخل أثناء التخزين. */
function makeRooms() {
  const all = new Map();
  return (name) => {
    if (!all.has(name)) {
      const m = new Map(), room = new SyncRoom({ storage: { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); } } });
      let turn = Promise.resolve();
      all.set(name, { fetch: (r) => (turn = turn.then(() => room.fetch(r))) });
    }
    return all.get(name);
  };
}
function claude(content = [say('مرحبا')], { status = 200, stop = 'end_turn' } = {}) {
  const c = { calls: [], status };
  c.fetchImpl = async (url, init) => {
    c.calls.push({ url: String(url), headers: new Headers(init.headers), payload: JSON.parse(init.body) });
    if (c.status !== 200) return new Response('{"type":"error","error":{"type":"x","message":"no"}}', { status: c.status, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: AI_MODEL, content, stop_reason: stop, usage: { input_tokens: 9, output_tokens: 3 } }), { headers: { 'content-type': 'application/json' } });
  };
  return c;
}
function req(body, { token = 'good', origin = ORIGIN, method = 'POST' } = {}) {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Origin: origin };
  return new Request('https://worker.example/api/ai', { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined });
}
const deps = (c, extra) => ({ verify, secretKey: 'sk_test', parties: [ORIGIN], apiKey: 'test-key', rooms: makeRooms(), fetchImpl: c.fetchImpl, ...extra });
const msgs = [{ role: 'user', text: 'هلا' }];

test('one question is one cheap Haiku call, with the key in a header only', async () => {
  const c = claude([{ type: 'thinking', thinking: '', signature: 's' }, say('أهلاً فيك')]);
  const res = await handleAi(req({ messages: msgs, context: '' }), deps(c));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: 'أهلاً فيك', left: DAILY_LIMIT - 1 });
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].url, 'https://api.anthropic.com/v1/messages');
  const p = c.calls[0].payload;
  assert.equal(p.model, 'claude-haiku-5-5');
  assert.deepEqual(p.output_config, { effort: 'low' });
  assert.equal(p.temperature, undefined);
  assert.ok(p.max_tokens <= 12000);
  assert.ok(!JSON.stringify(p).includes('test-key'));
});

test('instructions stay identical between questions, and pages are cached after them', async () => {
  const c = claude(), d = deps(c);
  await handleAi(req({ messages: msgs, context: 'صفحة: مشتريات', tools: true, today: '2026-12-22' }), d);
  await handleAi(req({ messages: msgs, context: 'صفحة: ثانية', tools: true, today: '2026-12-23' }), d);
  const [a, b] = c.calls.map((x) => x.payload);
  assert.deepEqual(a.system[0], b.system[0]);
  assert.deepEqual(a.tools, b.tools);
  assert.ok(a.system.every((s) => s.cache_control.type === 'ephemeral'));
  assert.match(a.system[1].text, /2026-12-22 \(Tuesday\)[\s\S]*صفحة: مشتريات/);
});

test('sends only recent messages, starting with the user', () => {
  const long = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', text: 'm' + i }));
  long.push({ role: 'user', text: 'last' });
  const out = recent(long);
  assert.ok(out.length <= 12);
  assert.equal(out[0].role, 'user');
  assert.equal(out.at(-1).content, 'last');
  const big = recent([{ role: 'user', text: 'x'.repeat(4000) }, { role: 'assistant', text: 'x'.repeat(4000) }, { role: 'user', text: 'x'.repeat(4000) }, { role: 'assistant', text: 'y'.repeat(4000) }, { role: 'user', text: 'z' }]);
  assert.ok(big.reduce((n, m) => n + m.content.length, 0) <= 12000);
  assert.deepEqual(recent([{ role: 'assistant', text: 'a' }, { role: 'user', text: 'b' }]), [{ role: 'user', content: 'b' }]);
});

test('30 a day per user, even when sent together, and it renews at midnight in Riyadh', async () => {
  const c = claude();
  let now = Date.parse('2026-12-28T20:59:00Z');
  const d = deps(c, { now: () => now });
  const all = await Promise.all(Array.from({ length: DAILY_LIMIT + 5 }, () => handleAi(req({ messages: msgs }), d)));
  assert.equal(DAILY_LIMIT, 30);
  assert.equal(all.filter((r) => r.status === 200).length, 30);
  assert.equal(c.calls.length, 30, 'over the limit nothing is spent');
  const over = await handleAi(req({ messages: msgs, today: '2030-01-01' }), d);
  assert.equal(over.status, 429);
  assert.equal((await over.json()).error, 'daily_limit');
  assert.equal((await handleAi(req({ messages: msgs }, { token: 'goodB' }), d)).status, 200, 'another user is separate');
  now += 60000;
  assert.equal((await handleAi(req({ messages: msgs }), d)).status, 200);
  assert.equal(dayKey(now), '2026-12-29');
});

test('a request the service refuses is given back', async () => {
  const c = claude([say('ok')], { status: 400 }), d = deps(c);
  const bad = await handleAi(req({ messages: msgs }), d);
  assert.equal(bad.status, 502);
  assert.ok(!(await bad.text()).includes('test-key'));
  c.status = 200;
  assert.equal((await (await handleAi(req({ messages: msgs }), d)).json()).left, 29);
});

test('bad requests cost nothing', async () => {
  const c = claude(), d = deps(c);
  const status = async (body, opt, extra) => (await handleAi(req(body, opt), { ...d, ...extra })).status;
  assert.equal(await status({ messages: msgs }, { token: 'bad' }), 401);
  assert.equal(await status({ messages: msgs }, { origin: 'https://evil.example' }), 403);
  assert.equal(await status({ messages: msgs }, {}, { apiKey: undefined }), 503);
  assert.equal(await status({ messages: [{ role: 'assistant', text: 'x' }] }), 400);
  assert.equal(await status({ messages: [{ role: 'user', text: '  ' }] }), 400);
  assert.equal(await status({ messages: [{ role: 'user', text: 'x'.repeat(4001) }] }), 400);
  assert.equal(await status({ messages: msgs, context: 'x'.repeat(60001) }), 413);
  assert.equal(await status(null, { method: 'OPTIONS' }), 204);
  assert.equal(c.calls.length, 0);
  assert.equal((await (await handleAi(req({ messages: msgs }), d)).json()).left, 29, 'none of them was counted');
});

test('offers tools only when asked and passes back only known calls', async () => {
  const c = claude([say('تم'), tool('create_page', { title: 'T', markdown: 'x' }), tool('delete_all', {})], { stop: 'tool_use' }), d = deps(c);
  const r = await (await handleAi(req({ messages: msgs, tools: true }), d)).json();
  assert.deepEqual(r.actions, [{ name: 'create_page', args: { title: 'T', markdown: 'x' } }]);
  assert.ok(c.calls[0].payload.tools.every((t) => t.input_schema.type === 'object' && !t.parameters));
  assert.equal((await (await handleAi(req({ messages: msgs }), d)).json()).actions, undefined);
  assert.equal(c.calls[1].payload.tools, undefined);
});

test('an edit cut off half way is dropped, never applied', async () => {
  const c = claude([say('أعدت كتابتها'), tool('rename_page', { page_id: 'p', title: 'n' }), tool('rewrite_page', { page_id: 'p', markdown: 'نصف' })], { stop: 'max_tokens' });
  const r = await (await handleAi(req({ messages: msgs, tools: true }), deps(c))).json();
  assert.equal(r.cut, true);
  assert.deepEqual(r.actions.map((a) => a.name), ['rename_page']);
});

test('a declined request says so', async () => {
  const res = await handleAi(req({ messages: msgs }), deps(claude([], { stop: 'refusal' })));
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error, 'refused');
});
