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

export default {
  async fetch(request, env) {
    const parties = (env.CLERK_AUTHORIZED_PARTIES || '').split(',').map((s) => s.trim()).filter(Boolean);
    return handleSync(request, {
      verify: verifyToken,
      secretKey: env.CLERK_SECRET_KEY,
      parties,
      rooms: (userId) => env.SYNC_ROOMS.get(env.SYNC_ROOMS.idFromName(userId))
    });
  }
};
