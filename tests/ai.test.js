import test from 'node:test';
import assert from 'node:assert/strict';
import { handleAi, AI_MODEL } from '../worker/index.js';

const ORIGIN = 'https://nooner.example';
const verify = async (token) => {
  if (token !== 'good') throw new Error('bad token');
  return { sub: 'user_abc123' };
};

function req(body, { token = 'good', origin = ORIGIN, method = 'POST' } = {}) {
  const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', Origin: origin };
  return new Request('https://worker.example/api/ai', { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined });
}

function fakeGemini(reply = 'مرحبا', status = 200) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, payload: JSON.parse(init.body) });
    if (status !== 200) return new Response('x', { status });
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: reply }] } }] }), { status: 200 });
  };
  return { calls, fetchImpl };
}

const base = (fetchImpl) => ({ verify, secretKey: 'sk_test', parties: [ORIGIN], apiKey: 'AIza-test', fetchImpl });
const msgs = [{ role: 'user', text: 'هلا' }];

test('returns the model reply and calls the Lite model with the key in a header', async () => {
  const g = fakeGemini('أهلاً فيك');
  const res = await handleAi(req({ messages: msgs, context: '' }), base(g.fetchImpl));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { text: 'أهلاً فيك' });
  assert.equal(g.calls[0].url, `https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`);
  assert.equal(AI_MODEL, 'gemini-3.5-flash-lite');
  assert.equal(g.calls[0].init.headers['x-goog-api-key'], 'AIza-test');
  assert.equal(g.calls[0].payload.generationConfig, undefined, 'no sampling params for this model');
});

test('puts page context into the system instruction and maps roles', async () => {
  const g = fakeGemini();
  const history = [{ role: 'user', text: 'س1' }, { role: 'assistant', text: 'ج1' }, { role: 'user', text: 'س2' }];
  await handleAi(req({ messages: history, context: 'صفحة: مشتريات' }), base(g.fetchImpl));
  const p = g.calls[0].payload;
  assert.match(p.systemInstruction.parts[0].text, /صفحة: مشتريات/);
  assert.deepEqual(p.contents.map((c) => c.role), ['user', 'model', 'user']);
});

test('rejects missing or invalid token without calling Gemini', async () => {
  const g = fakeGemini();
  const res = await handleAi(req({ messages: msgs }, { token: 'bad' }), base(g.fetchImpl));
  assert.equal(res.status, 401);
  assert.equal(g.calls.length, 0);
});

test('rejects a foreign origin', async () => {
  const g = fakeGemini();
  const res = await handleAi(req({ messages: msgs }, { origin: 'https://evil.example' }), base(g.fetchImpl));
  assert.equal(res.status, 403);
  assert.equal(g.calls.length, 0);
});

test('rejects a conversation that does not end with a user message', async () => {
  const g = fakeGemini();
  const res = await handleAi(req({ messages: [{ role: 'assistant', text: 'x' }] }), base(g.fetchImpl));
  assert.equal(res.status, 400);
  assert.equal(g.calls.length, 0);
});

test('rejects oversized context and oversized messages', async () => {
  const g = fakeGemini();
  const big = await handleAi(req({ messages: msgs, context: 'x'.repeat(60001) }), base(g.fetchImpl));
  assert.equal(big.status, 413);
  const long = await handleAi(req({ messages: [{ role: 'user', text: 'x'.repeat(4001) }] }), base(g.fetchImpl));
  assert.equal(long.status, 400);
  assert.equal(g.calls.length, 0);
});

test('reports upstream failures as 502 without leaking the key', async () => {
  const g = fakeGemini('', 500);
  const res = await handleAi(req({ messages: msgs }), base(g.fetchImpl));
  assert.equal(res.status, 502);
  assert.ok(!(await res.text()).includes('AIza-test'));
});

test('answers CORS preflight for the app origin', async () => {
  const g = fakeGemini();
  const res = await handleAi(req(null, { method: 'OPTIONS' }), base(g.fetchImpl));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
});
