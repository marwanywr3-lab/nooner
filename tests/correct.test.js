import test from 'node:test';
import assert from 'node:assert/strict';
import { SyncRoom } from '../worker/index.js';
import { handleCorrect, CORRECT_MODEL, DAILY_LIMIT, pngSize } from '../worker/correct.js';

const ORIGIN = 'https://nooner.example';
const verify = async (token) => { if (token !== 'good') throw new Error('bad token'); return { sub: 'user_abc123' }; };

function png(w, h) {
  const b = Buffer.alloc(80);
  Buffer.from('\x89PNG\r\n\x1a\n', 'latin1').copy(b);
  b.writeUInt32BE(13, 8); b.write('IHDR', 12, 'latin1'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b.toString('base64');
}
function makeRooms() {
  const all = new Map();
  return (name) => {
    if (!all.has(name)) { const m = new Map(); all.set(name, new SyncRoom({ storage: { get: async (k) => m.get(k), put: async (k, v) => { m.set(k, v); } } })); }
    return all.get(name);
  };
}
function claude(reply = '{"text":"اجتماع","sure":true}', { status = 200, stop = 'end_turn' } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), headers: new Headers(init.headers), payload: JSON.parse(init.body) });
    if (status !== 200) return new Response('{"type":"error","error":{"type":"authentication_error","message":"no"}}', { status, headers: { 'content-type': 'application/json' } });
    return new Response(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: CORRECT_MODEL, content: [{ type: 'text', text: reply }], stop_reason: stop, usage: { input_tokens: 420, output_tokens: 18 } }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { calls, fetchImpl };
}
function req(body, { token = 'good', origin = ORIGIN, method = 'POST' } = {}) {
  return new Request('https://worker.example/api/correct', { method, headers: { Authorization: 'Bearer ' + token, Origin: origin }, body: method === 'POST' ? JSON.stringify(body) : undefined });
}
const deps = (c, extra) => ({ verify, secretKey: 'sk', parties: [ORIGIN], apiKey: 'test-key', rooms: makeRooms(), fetchImpl: c.fetchImpl, ...extra });

test('يرسل الصورة وحدها إلى Haiku ويرجع النص', async () => {
  const c = claude();
  const res = await handleCorrect(req({ image: png(560, 224), page: 'سر' }), deps(c));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: 'اجتماع', sure: true, left: DAILY_LIMIT - 1, tokens: [420, 18] });
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(c.calls[0].headers.get('authorization'), 'Bearer test-key');
  const p = c.calls[0].payload;
  assert.equal(p.model, 'claude-haiku-5-5');
  assert.deepEqual(p.thinking, { type: 'disabled' });
  assert.equal(p.messages[0].content[0].source.data, png(560, 224));
  assert.ok(!JSON.stringify(p).includes('سر'), 'لا يمر أي حقل آخر');
});

test('بدون مفتاح أو دخول أو من موقع آخر لا يُستدعى النموذج', async () => {
  const c = claude();
  assert.equal((await handleCorrect(req({ image: png(100, 100) }), deps(c, { apiKey: undefined }))).status, 503);
  assert.equal((await handleCorrect(req({ image: png(100, 100) }, { token: 'x' }), deps(c))).status, 401);
  assert.equal((await handleCorrect(req({ image: png(100, 100) }, { origin: 'https://evil.example' }), deps(c))).status, 403);
  assert.equal((await handleCorrect(req(null, { method: 'OPTIONS' }), deps(c))).status, 204);
  assert.equal(c.calls.length, 0);
});

test('يرفض ما ليس صورة صغيرة', async () => {
  const c = claude();
  for (const image of [undefined, 5, 'abc', 'x'.repeat(500), png(5000, 100), png(100, 5000), png(0, 10), png(100, 100) + 'A'.repeat(400000)]) {
    assert.equal((await handleCorrect(req({ image }), deps(c))).status, 400);
  }
  assert.equal(c.calls.length, 0);
  assert.deepEqual(pngSize(png(560, 224)), { w: 560, h: 224 });
});

test('الحد اليومي يوقف ثم يرجع في اليوم التالي', async () => {
  const c = claude();
  let time = Date.parse('2026-12-26T10:00:00Z');
  const d = deps(c, { now: () => time });
  for (let i = 0; i < DAILY_LIMIT; i++) assert.equal((await handleCorrect(req({ image: png(100, 100) }), d)).status, 200);
  assert.equal((await handleCorrect(req({ image: png(100, 100) }), d)).status, 429);
  assert.equal(c.calls.length, DAILY_LIMIT);
  time += 86400000;
  assert.equal((await handleCorrect(req({ image: png(100, 100) }), d)).status, 200);
});

test('أخطاء النموذج لا تكشف المفتاح ولا ترجع نصًا ناقصًا', async () => {
  const bad = await handleCorrect(req({ image: png(100, 100) }), deps(claude('', { status: 401 })));
  assert.equal(bad.status, 502);
  assert.ok(!(await bad.text()).includes('test-key'));
  assert.equal((await handleCorrect(req({ image: png(100, 100) }), deps(claude('{"text":"نص', { stop: 'max_tokens' })))).status, 502);
  assert.equal((await handleCorrect(req({ image: png(100, 100) }), deps(claude('', { stop: 'refusal' })))).status, 502);
  const blank = await (await handleCorrect(req({ image: png(100, 100) }), deps(claude('{"text":" ","sure":false}')))).json();
  assert.equal(blank.text, '');
});
