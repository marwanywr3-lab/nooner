/* خادم المزامنة على Cloudflare Workers.
   الـ Worker يتحقق من رمز Clerk، ثم يحوّل الطلب إلى Durable Object خاص بكل مستخدم.
   Durable Object يتسلسل فيه الكتابات، فلا يكتب جهازان فوق بعض. */
import { verifyToken } from '@clerk/backend';

const MAX_BODY = 5 * 1024 * 1024;
const USER_ID = /^user_[A-Za-z0-9]{1,80}$/;

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers }
  });
}

/* يُستدعى من الـ Durable Object. التخزين هو ctx.storage، والكتابة تتم فقط إذا تطابقت النسخة. */
export class SyncRoom {
  constructor(ctx) {
    this.storage = ctx.storage;
  }

  async fetch(request) {
    if (request.method === 'GET') {
      return json(200, (await this.storage.get('doc')) ?? { version: 0, state: null });
    }
    if (request.method !== 'PUT') return json(405, { error: 'method' });

    const text = await request.text();
    if (text.length > MAX_BODY) return json(413, { error: 'too_large' });
    let body;
    try { body = JSON.parse(text); } catch { return json(400, { error: 'bad_json' }); }
    if (!body || typeof body.state !== 'object' || body.state === null || Array.isArray(body.state)) {
      return json(400, { error: 'bad_state' });
    }

    const current = (await this.storage.get('doc')) ?? { version: 0, state: null };
    if (Number(body.baseVersion) !== current.version) return json(409, current);
    const next = { version: current.version + 1, state: body.state };
    await this.storage.put('doc', next);
    return json(200, { version: next.version });
  }
}

/* منطق الطلب كاملًا: الأصل، والرمز، والتوجيه. verify وrooms قابلان للاستبدال في الاختبارات. */
export async function handleSync(request, { verify, secretKey, parties, rooms }) {
  const origin = request.headers.get('Origin');
  if (origin && !parties.includes(origin)) return json(403, { error: 'origin' });
  const cors = origin ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    Vary: 'Origin'
  } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

  const url = new URL(request.url);
  if (url.pathname !== '/api/state') return json(404, { error: 'not_found' }, cors);

  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  let userId = null;
  try {
    const claims = await verify(token, { secretKey, authorizedParties: parties });
    userId = claims.sub;
  } catch { /* رمز غير صالح */ }
  if (!userId || !USER_ID.test(userId)) return json(401, { error: 'unauthorized' }, cors);

  const stub = rooms(userId);
  const inner = await stub.fetch(new Request('https://room/state', {
    method: request.method,
    headers: { 'Content-Type': 'application/json' },
    body: request.method === 'PUT' ? await request.text() : undefined
  }));
  const headers = new Headers(inner.headers);
  Object.entries(cors).forEach(([k, v]) => headers.set(k, v));
  return new Response(inner.body, { status: inner.status, headers });
}

/* مساعدة LINA: الـ Worker يحمل مفتاح Gemini كسر، ويتحقق من هوية المستخدم قبل أي استدعاء.
   لا نرسل temperature أو top_p أو top_k لأن النموذج الجديد يرفضها. */
export const AI_MODEL = 'gemini-3.5-flash-lite';
const MAX_MESSAGES = 30;
const MAX_MESSAGE_CHARS = 4000;
const MAX_CONTEXT_CHARS = 60000;

const SYSTEM = 'أنتِ LINA، مساعدة مدمجة في تطبيق nooner لتدوين الملاحظات. أجيبي باللغة التي يكتب بها المستخدم. ' +
  'لديك صفحات المستخدم ومحادثاته السابقة معك كسياق، استخدميها عند الحاجة ولا تختلقي محتوى غير موجود فيها.';

export async function handleAi(request, { verify, secretKey, parties, apiKey, fetchImpl = fetch }) {
  const origin = request.headers.get('Origin');
  if (origin && !parties.includes(origin)) return json(403, { error: 'origin' });
  const cors = origin ? {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin'
  } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return json(405, { error: 'method' }, cors);

  const token = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  let userId = null;
  try {
    const claims = await verify(token, { secretKey, authorizedParties: parties });
    userId = claims.sub;
  } catch { /* رمز غير صالح */ }
  if (!userId || !USER_ID.test(userId)) return json(401, { error: 'unauthorized' }, cors);

  let body;
  try { body = JSON.parse(await request.text()); } catch { return json(400, { error: 'bad_json' }, cors); }
  const messages = Array.isArray(body && body.messages) ? body.messages : null;
  const context = typeof (body && body.context) === 'string' ? body.context : '';
  if (!messages || messages.length < 1 || messages.length > MAX_MESSAGES) return json(400, { error: 'bad_messages' }, cors);
  if (context.length > MAX_CONTEXT_CHARS) return json(413, { error: 'context_too_large' }, cors);
  for (const m of messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.text !== 'string' || m.text.length > MAX_MESSAGE_CHARS) {
      return json(400, { error: 'bad_message' }, cors);
    }
  }
  if (messages[messages.length - 1].role !== 'user') return json(400, { error: 'last_must_be_user' }, cors);

  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.text }] }));
  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM + (context ? '\n\nسياق المستخدم:\n' + context : '') }] },
    contents
  };

  let upstream;
  try {
    upstream = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${AI_MODEL}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(payload)
    });
  } catch {
    return json(502, { error: 'upstream' }, cors);
  }
  if (!upstream.ok) return json(502, { error: 'upstream', status: upstream.status }, cors);

  const data = await upstream.json();
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const text = parts.map((p) => p.text || '').join('').trim();
  if (!text) return json(502, { error: 'empty' }, cors);
  return json(200, { text }, cors);
}

export default {
  async fetch(request, env) {
    const parties = (env.CLERK_AUTHORIZED_PARTIES || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (new URL(request.url).pathname === '/api/ai') {
      return handleAi(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, apiKey: env.GEMINI_API_KEY });
    }
    return handleSync(request, {
      verify: verifyToken,
      secretKey: env.CLERK_SECRET_KEY,
      parties,
      rooms: (userId) => env.SYNC_ROOMS.get(env.SYNC_ROOMS.idFromName(userId))
    });
  }
};
