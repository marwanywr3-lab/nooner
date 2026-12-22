/* التذكيرات والتطبيق مقفل: Web Push من الـ Worker نفسه بلا خدمة وسيطة.
   كل مستخدم له Durable Object باسم push:<id> فيه مفتاح VAPID خاص به (يُولَّد هنا ولا يخرج)، وأجهزته، وتذكيراته القادمة. */
const enc = new TextEncoder();
const MAX_ITEMS = 200;
const MAX_SUBS = 10;
const LATE = 6 * 3600000;
const HORIZON = 100 * 86400000;
/* خوادم إشعارات المتصفحات فقط، حتى لا يُستعمل الخادم لإرسال طلبات إلى أي عنوان. */
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;

export function b64u(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(text) {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}
function join(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/* تشفير الرسالة لجهاز واحد: RFC 8291 مع aes128gcm (RFC 8188). */
export async function encryptPush(sub, text) {
  const theirs = unb64u(sub.p256dh), auth = unb64u(sub.auth);
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const peer = await crypto.subtle.importKey('raw', theirs, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: peer }, pair.privateKey, 256));
  const ikm = await hkdf(auth, shared, join(enc.encode('WebPush: info\0'), theirs, ours), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, join(enc.encode(text), new Uint8Array([2]))));
  return join(salt, new Uint8Array([0, 0, 16, 0, ours.length]), ours, body);
}

export async function vapidHeader(keys, endpoint, subject, now) {
  const part = (o) => b64u(enc.encode(JSON.stringify(o)));
  const head = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: subject });
  const key = await crypto.subtle.importKey('jwk', keys.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head));
  return `vapid t=${head}.${b64u(sig)}, k=${keys.pub}`;
}

export function cleanSub(s) {
  if (!s || typeof s.endpoint !== 'string' || s.endpoint.length > 1000 || !s.keys) return null;
  let url;
  try { url = new URL(s.endpoint); } catch { return null; }
  if (url.protocol !== 'https:' || url.port || !HOSTS.test(url.hostname)) return null;
  try {
    if (unb64u(s.keys.p256dh).length !== 65 || unb64u(s.keys.auth).length !== 16) return null;
  } catch { return null; }
  return { endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth };
}

function cleanItems(list, now) {
  return list.slice(0, MAX_ITEMS).filter((x) => x && typeof x.id === 'string' && x.id.length <= 80 && typeof x.title === 'string' &&
    Number.isFinite(x.at) && x.at > now - 60000 && x.at < now + HORIZON && /^[a-z0-9]{1,40}$/i.test(x.page))
    .map((x) => ({ id: x.id, at: x.at, title: x.title.slice(0, 200), page: x.page })).sort((a, b) => a.at - b.at);
}

export class PushBox {
  constructor(storage, { subject, fetchImpl = (...a) => fetch(...a), now = Date.now } = {}) {
    Object.assign(this, { storage, subject: subject || 'https://nooner.marwanbarbood.com', fetchImpl, now });
  }

  async keys() {
    let k = await this.storage.get('vapid');
    if (k) return k;
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    k = { pub: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)), jwk: await crypto.subtle.exportKey('jwk', pair.privateKey) };
    await this.storage.put('vapid', k);
    return k;
  }

  async handle(body) {
    if (body.op === 'key') return [200, { key: (await this.keys()).pub }];
    let subs = (await this.storage.get('subs')) || [];
    if (body.op === 'off') {
      await this.storage.put('subs', subs.filter((s) => s.endpoint !== body.endpoint));
      return [200, { ok: true }];
    }
    if (body.op === 'test') {
      const mine = subs.filter((s) => s.endpoint === body.endpoint);
      if (!mine.length) return [404, { error: 'no_device' }];
      const sent = await this.send(mine, { id: 'test', title: String(body.title || 'nooner').slice(0, 200), page: '' });
      return sent ? [200, { ok: true }] : [502, { error: 'push' }];
    }
    if (body.op !== 'set' || !Array.isArray(body.items)) return [400, { error: 'bad_request' }];
    if (body.sub) {
      const sub = cleanSub(body.sub);
      if (!sub) return [400, { error: 'bad_sub' }];
      subs = subs.filter((s) => s.endpoint !== sub.endpoint).concat([sub]).slice(-MAX_SUBS);
      await this.storage.put('subs', subs);
    }
    const items = cleanItems(body.items, this.now());
    await this.storage.put('items', items);
    await this.arm(items);
    return [200, { ok: true, n: items.length }];
  }

  async arm(items) {
    if (items.length) await this.storage.setAlarm(Math.max(items[0].at, this.now() + 1000));
    else await this.storage.deleteAlarm();
  }

  /* نحذف المستحق قبل الإرسال: إعادة المحاولة لا تكرر التنبيه على الجهاز. */
  async alarm() {
    const now = this.now(), items = (await this.storage.get('items')) || [];
    const due = items.filter((x) => x.at <= now + 1000), rest = items.filter((x) => x.at > now + 1000);
    await this.storage.put('items', rest);
    await this.arm(rest);
    const subs = (await this.storage.get('subs')) || [];
    for (const x of due) if (x.at > now - LATE) await this.send(subs, x);
  }

  async send(subs, item) {
    const keys = await this.keys(), dead = [];
    const text = JSON.stringify({ id: item.id, title: item.title, page: item.page });
    const results = await Promise.all(subs.map(async (s) => {
      try {
        const res = await this.fetchImpl(s.endpoint, {
          method: 'POST',
          headers: { Authorization: await vapidHeader(keys, s.endpoint, this.subject, this.now()), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '14400', Urgency: 'high' },
          body: await encryptPush(s, text)
        });
        if (res.status === 404 || res.status === 410) dead.push(s.endpoint);
        return res.ok;
      } catch { return false; }
    }));
    if (dead.length) {
      const now = (await this.storage.get('subs')) || [];
      await this.storage.put('subs', now.filter((s) => !dead.includes(s.endpoint)));
    }
    return results.some(Boolean);
  }
}
