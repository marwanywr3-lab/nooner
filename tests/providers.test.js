/* يختبر الربط بالمكتبتين الفعليتين مع fetch وهمي: لا يخرج أي طلب من الجهاز. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { providers, UserError } from '../server/providers.js';

const sent = [];
let reply;
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  sent.push({ url: request.url, headers: request.headers, body: JSON.parse(await request.text()) });
  return reply();
};
process.env.ANTHROPIC_API_KEY = 'test-dummy';
process.env.GEMINI_API_KEY = 'test-dummy';
delete process.env.ANTHROPIC_BASE_URL;
delete process.env.ANTHROPIC_AUTH_TOKEN;

const sse = (events) => () => new Response(
  events.map((e) => `event: ${e.type ?? e.event_type}\ndata: ${JSON.stringify(e)}\n\n`).join(''),
  { headers: { 'content-type': 'text/event-stream' } });

const claudeReply = (stop) => sse([
  { type: 'message_start', message: { id: 'msg_1', type: 'message', role: 'assistant', model: 'm', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } },
  { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'مرحبا' } },
  { type: 'content_block_stop', index: 0 },
  { type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 2 } },
  { type: 'message_stop' },
]);

async function collect(provider, model) {
  const parts = [];
  for await (const part of providers[provider]({ model, system: 'S', prompt: 'P', signal: new AbortController().signal })) parts.push(part);
  return parts;
}

test('Haiku 5.5: طلب عادي دون تحويل تلقائي', async () => {
  reply = claudeReply('end_turn');
  assert.deepEqual(await collect('anthropic', 'claude-haiku-5-5'), [{ text: 'مرحبا' }]);
  const { url, headers, body } = sent.at(-1);
  assert.match(url, /^https:\/\/api\.anthropic\.com\/v1\/messages/);
  assert.equal(body.model, 'claude-haiku-5-5');
  assert.equal(body.stream, true);
  assert.deepEqual(body.output_config, { effort: 'low' });
  assert.equal(body.fallbacks, undefined);
  assert.doesNotMatch(headers.get('anthropic-beta') ?? '', /fallback/);
});

test('Sonnet 5.5: يرسل التحويل التلقائي', async () => {
  reply = claudeReply('max_tokens');
  const parts = await collect('anthropic', 'claude-sonnet-5-5');
  assert.equal(parts.length, 2);
  assert.ok(parts[1].note);
  assert.equal(sent.at(-1).body.fallbacks, 'default');
  assert.match(sent.at(-1).headers.get('anthropic-beta'), /server-side-fallback-2026-07-01/);
});

test('رفض Claude ومفتاح خاطئ يصلان برسالة مفهومة', async () => {
  reply = claudeReply('refusal');
  await assert.rejects(collect('anthropic', 'claude-haiku-5-5'), UserError);
  reply = () => Response.json({ type: 'error', error: { type: 'authentication_error', message: 'bad' } }, { status: 401 });
  await assert.rejects(collect('anthropic', 'claude-haiku-5-5'), /e_claudeAuth/);
});

for (const model of ['gemini-3.8-flash', 'gemini-4-hydrogen']) {
  test(`${model}: يقرأ البث ولا يطلب الحفظ`, async () => {
    reply = sse([
      { event_type: 'step.delta', index: 0, delta: { type: 'text', text: 'أهلا' } },
      { event_type: 'interaction.completed', interaction: { id: 'i1', status: 'completed' } },
    ]);
    assert.deepEqual(await collect('google', model), [{ text: 'أهلا' }]);
    const { url, body } = sent.at(-1);
    assert.match(url, /^https:\/\/generativelanguage\.googleapis\.com\/.*interactions/);
    assert.equal(body.model, model);
    assert.equal(body.store, false);
    assert.equal(body.system_instruction, 'S');
  });
}

test('خطأ Gemini يصل برقم الحالة', async () => {
  reply = () => Response.json({ error: { code: 400, message: 'bad key' } }, { status: 400 });
  await assert.rejects(collect('google', 'gemini-3.8-flash'), { message: 'e_gemini', status: 400 });
});
