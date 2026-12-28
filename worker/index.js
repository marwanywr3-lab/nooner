/* خادم المزامنة على Cloudflare Workers.
   الـ Worker يتحقق من رمز Clerk، ثم يحوّل الطلب إلى Durable Object خاص بكل مستخدم.
   Durable Object يتسلسل فيه الكتابات، فلا يكتب جهازان فوق بعض. */
import { verifyToken } from '@clerk/backend';
import { PushBox } from './push.js';
import { handleAi, countUse } from './ai.js';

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

  /* غرف التذكيرات (push:<id>) تستعمل نفس الصنف ببيانات مستقلة، والمنبّه لا يُضبط إلا فيها. */
  async alarm() {
    if (await this.storage.get('meta')) await this.expire(Date.now());
    else await new PushBox(this.storage).alarm();
  }

  /* الملاحظات المؤقتة تُحذف من الخادم في وقتها حتى لو لم يُفتح أي جهاز. */
  async expire(now) {
    const current = await this.load();
    const pages = (current.state && current.state.pages) || {};
    const gone = Object.keys(pages).filter((id) => pages[id] && pages[id].expiresAt <= now);
    if (gone.length) {
      for (const id of gone) {
        const parent = pages[id].parentId;
        delete pages[id];
        for (const p of Object.values(pages)) if (p && p.parentId === id) p.parentId = parent;
      }
      current.state.order = (current.state.order || []).filter((id) => pages[id]);
      await this.bury(gone);
      await this.save({ version: current.version + 1, state: current.state });
    }
    await this.schedule(current.state);
  }

  /* نتذكر معرّفات ما انتهت مدته، حتى لا يعيده جهاز يحمل نسخة قديمة. */
  async bury(ids) {
    const old = (await this.storage.get('expired')) || [];
    await this.storage.put('expired', old.concat(ids).slice(-500));
  }

  /* يُطبق على كل ما يرفعه جهاز: المنتهي لا يعود، والمدة لا تسقط من تطبيق قديم لا يعرفها. */
  async guard(state, stored, now) {
    const pages = (state && state.pages) || {};
    const before = (stored && stored.pages) || {};
    const buried = new Set((await this.storage.get('expired')) || []);
    const fresh = [];
    const removed = [];
    for (const id of Object.keys(pages)) {
      const p = pages[id];
      const was = before[id];
      if (!p) continue;
      if (was && was.expiresAt && !p.expiresAt && p.updatedAt === was.updatedAt) p.expiresAt = was.expiresAt;
      if (!buried.has(id) && !(p.expiresAt <= now)) continue;
      if (!buried.has(id)) fresh.push(id);
      removed.push(id);
      delete pages[id];
      for (const q of Object.values(pages)) if (q && q.parentId === id) q.parentId = p.parentId;
    }
    if (fresh.length) await this.bury(fresh);
    if (removed.length && state.order) state.order = state.order.filter((id) => pages[id]);
    return removed;
  }

  async schedule(state) {
    if (!this.storage.setAlarm) return;
    const times = Object.values((state && state.pages) || {}).map((p) => p && p.expiresAt).filter((x) => x > 0);
    if (times.length) await this.storage.setAlarm(Math.max(Math.min(...times), Date.now() + 1000));
  }

  async fetch(request) {
    if (new URL(request.url).pathname === '/use') return json(200, await countUse(this.storage, await request.json()));
    if (new URL(request.url).pathname === '/push') {
      const [status, body] = await new PushBox(this.storage).handle(await request.json());
      return json(status, body);
    }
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
    const expired = await this.guard(body.state, current.state, Date.now());
    const next = { version: current.version + 1, state: body.state };
    await this.save(next);
    await this.schedule(next.state);
    return json(200, expired.length ? { version: next.version, expired } : { version: next.version });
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

export async function handlePush(request, { verify, secretKey, parties, rooms }) {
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
  if (text.length > 200000) return json(413, { error: 'too_large' }, cors);
  let body;
  try { body = JSON.parse(text); } catch { return json(400, { error: 'bad_json' }, cors); }
  if (!body || typeof body !== 'object') return json(400, { error: 'bad_json' }, cors);
  const inner = await rooms('push:' + userId).fetch(new Request('https://room/push', { method: 'POST', body: JSON.stringify(body) }));
  return json(inner.status, await inner.json(), cors);
}

export default {
  async fetch(request, env) {
    const parties = (env.CLERK_AUTHORIZED_PARTIES || '').split(',').map((s) => s.trim()).filter(Boolean);
    const rooms = (name) => env.SYNC_ROOMS.get(env.SYNC_ROOMS.idFromName(name));
    const path = new URL(request.url).pathname;
    if (path.startsWith('/api/public/')) return handlePublic(request, { rooms });
    if (path === '/api/publish') return handlePublish(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, rooms });
    if (path === '/api/push') return handlePush(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, rooms });
    if (path === '/api/ai') {
      return handleAi(request, { verify: verifyToken, secretKey: env.CLERK_SECRET_KEY, parties, apiKey: env.ANTHROPIC_API_KEY, rooms });
    }
    return handleSync(request, {
      verify: verifyToken,
      secretKey: env.CLERK_SECRET_KEY,
      parties,
      rooms
    });
  }
};
