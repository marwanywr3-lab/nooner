/* خادم المزامنة على Cloudflare Workers.
   الـ Worker يتحقق من رمز Clerk، ثم يحوّل الطلب إلى Durable Object خاص بكل مستخدم.
   Durable Object يتسلسل فيه الكتابات، فلا يكتب جهازان فوق بعض. */
import { verifyToken } from '@clerk/backend';

const MAX_BODY = 5 * 1024 * 1024;
const CHUNK = 500000;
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

  /* القيمة الواحدة في التخزين حدها 2MB، فنقسم المستند إلى أجزاء. النسخ القديمة محفوظة تحت 'doc'. */
  async load() {
    const meta = await this.storage.get('meta');
    if (!meta) return (await this.storage.get('doc')) ?? { version: 0, state: null };
    const parts = await Promise.all(Array.from({ length: meta.chunks }, (_, i) => this.storage.get('part' + i)));
    return { version: meta.version, state: JSON.parse(parts.join('')) };
  }

  async save(next) {
    const old = await this.storage.get('meta');
    const text = JSON.stringify(next.state);
    const chunks = Math.ceil(text.length / CHUNK);
    /* بلا await بينها: تُكتب كلها كعملية واحدة أو لا يُكتب شيء. */
    const writes = [this.storage.put('meta', { version: next.version, chunks }), this.storage.delete('doc')];
    for (let i = 0; i < chunks; i++) writes.push(this.storage.put('part' + i, text.slice(i * CHUNK, (i + 1) * CHUNK)));
    for (let i = chunks; i < (old ? old.chunks : 0); i++) writes.push(this.storage.delete('part' + i));
    await Promise.all(writes);
  }

  async fetch(request) {
    if (request.method === 'GET') return json(200, await this.load());
    if (request.method !== 'PUT') return json(405, { error: 'method' });

    const text = await request.text();
    if (text.length > MAX_BODY) return json(413, { error: 'too_large' });
    let body;
    try { body = JSON.parse(text); } catch { return json(400, { error: 'bad_json' }); }
    if (!body || typeof body.state !== 'object' || body.state === null || Array.isArray(body.state)) {
      return json(400, { error: 'bad_state' });
    }

    const current = await this.load();
    if (Number(body.baseVersion) !== current.version) return json(409, current);
    const next = { version: current.version + 1, state: body.state };
    await this.save(next);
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

/* النشر العام: نسخة للقراءة فقط برابط عشوائي. صاحبها وحده يحدّثها أو يوقفها.
   كل نسخة في Durable Object مستقل باسم pub:<slug>، منفصل عن بيانات المستخدمين. */
const SLUG = /^[a-z0-9]{16}$/;
const MAX_PAGES = 60;

function newSlug() {
  const abc = 'abcdefghijklmnopqrstuvwxyz234567';
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => abc[n % 32]).join('');
}

export async function handlePublic(request, { rooms }) {
  const cors = { 'Access-Control-Allow-Origin': '*' };
  if (request.method !== 'GET') return json(405, { error: 'method' }, cors);
  const slug = new URL(request.url).pathname.slice('/api/public/'.length);
  if (!SLUG.test(slug)) return json(404, { error: 'not_found' }, cors);
  const room = await (await rooms('pub:' + slug).fetch(new Request('https://room/state'))).json();
  if (!room.state || !room.state.doc) return json(404, { error: 'not_found' }, cors);
  return json(200, room.state.doc, cors);
}

export async function handlePublish(request, { verify, secretKey, parties, rooms }) {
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
  try { userId = (await verify(token, { secretKey, authorizedParties: parties })).sub; } catch { /* رمز غير صالح */ }
  if (!userId || !USER_ID.test(userId)) return json(401, { error: 'unauthorized' }, cors);

  const text = await request.text();
  if (text.length > MAX_BODY - 1000) return json(413, { error: 'too_large' }, cors);
  let body;
  try { body = JSON.parse(text); } catch { return json(400, { error: 'bad_json' }, cors); }
  if (!body || typeof body !== 'object') return json(400, { error: 'bad_json' }, cors);
  if (body.slug !== undefined && !SLUG.test(body.slug)) return json(400, { error: 'bad_slug' }, cors);
  const remove = body.remove === true;
  if (remove && !body.slug) return json(400, { error: 'bad_slug' }, cors);
  if (!remove) {
    const ok = Array.isArray(body.pages) && body.pages.length >= 1 && body.pages.length <= MAX_PAGES &&
      body.pages.every((p) => p && typeof p.title === 'string' && Array.isArray(p.blocks));
    if (!ok) return json(400, { error: 'bad_pages' }, cors);
  }

  const slug = body.slug || newSlug();
  const room = rooms('pub:' + slug);
  const current = await (await room.fetch(new Request('https://room/state'))).json();
  if (body.slug && !current.state) return json(404, { error: 'not_found' }, cors);
  if (current.state && current.state.owner !== userId) return json(403, { error: 'not_owner' }, cors);
  const doc = remove ? null : { lang: body.lang === 'ar' ? 'ar' : 'en', pages: body.pages };
  const res = await room.fetch(new Request('https://room/state', {
    method: 'PUT',
    body: JSON.stringify({ baseVersion: current.version, state: { owner: userId, doc } })
  }));
  if (!res.ok) return json(res.status, { error: 'save' }, cors);
  return json(200, { slug }, cors);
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
    const rooms = (name) => env.SYNC_ROOMS.get(env.SYNC_ROOMS.idFromName(name));
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/public/')) return handlePublic(request, { rooms });
    if (path === '/api/publish') return handlePublish(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, rooms });
    if (path === '/api/ai') {
      return handleAi(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, apiKey: env.GEMINI_API_KEY });
    }
    return handleSync(request, {
      verify: verifyToken,
      secretKey: env.CLERK_SECRET_KEY,
      parties,
      rooms
    });
  }
};
