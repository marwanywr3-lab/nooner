/* خادم المزامنة: يحفظ مستند كل مستخدم بعد التحقق من رمز Clerk.
   يعمل بمفردة على أي مضيف يشغّل Node 22+، ولا يحتاج قاعدة بيانات.
   متغيرات البيئة:
     CLERK_SECRET_KEY   مفتاح Clerk السري (sk_live_... أو sk_test_...)
     CLERK_AUTHORIZED_PARTIES   النطاقات المسموحة، مفصولة بفاصلة، مثل https://nooner.marwanbarbood.com
     DATA_DIR           مجلد الحفظ (الافتراضي ./data)
     PORT               المنفذ (الافتراضي 4190)
*/
import http from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { verifyToken } from '@clerk/backend';

const MAX_BODY = 5 * 1024 * 1024;
const USER_ID = /^user_[A-Za-z0-9]{1,80}$/;

export function createSyncServer({ secretKey, authorizedParties = [], dataDir, verify = verifyToken }) {
  const origins = new Set(authorizedParties);

  async function userFromRequest(req) {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return null;
    try {
      const claims = await verify(token, { secretKey, authorizedParties: [...origins] });
      return USER_ID.test(claims.sub) ? claims.sub : null;
    } catch {
      return null;
    }
  }

  async function readDoc(userId) {
    try {
      return JSON.parse(await readFile(path.join(dataDir, `${userId}.json`), 'utf8'));
    } catch {
      return { version: 0, state: null };
    }
  }

  async function writeDoc(userId, doc) {
    await mkdir(dataDir, { recursive: true });
    const file = path.join(dataDir, `${userId}.json`);
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, JSON.stringify(doc));
    await rename(tmp, file);
  }

  function send(res, code, body) {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0;
      const chunks = [];
      req.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BODY) { reject(new Error('too large')); req.destroy(); return; }
        chunks.push(chunk);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }

  let queue = Promise.resolve();
  /* كتابة واحدة في كل مرة تمنع تداخل التحديثات من جهازين. */
  const locked = (fn) => (queue = queue.then(fn, fn));

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname !== '/api/state') return send(res, 404, { error: 'not_found' });
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) return send(res, 403, { error: 'origin' });
    const cors = origin && origins.has(origin) ? {
      'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS', Vary: 'Origin'
    } : {};
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }

    const userId = await userFromRequest(req);
    if (!userId) { res.writeHead(401, cors); return res.end(JSON.stringify({ error: 'unauthorized' })); }
    for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);

    try {
      if (req.method === 'GET') {
        return send(res, 200, await readDoc(userId));
      }
      if (req.method === 'PUT') {
        const body = JSON.parse(await readBody(req));
        if (!body || typeof body.state !== 'object' || body.state === null || Array.isArray(body.state)) {
          return send(res, 400, { error: 'bad_state' });
        }
        return locked(async () => {
          const current = await readDoc(userId);
          if (Number(body.baseVersion) !== current.version) {
            return send(res, 409, current);
          }
          const next = { version: current.version + 1, state: body.state };
          await writeDoc(userId, next);
          return send(res, 200, { version: next.version });
        });
      }
      return send(res, 405, { error: 'method' });
    } catch (error) {
      return send(res, error.message === 'too large' ? 413 : 400, { error: 'bad_request' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const secretKey = process.env.CLERK_SECRET_KEY;
  if (!secretKey) {
    console.error('CLERK_SECRET_KEY is required.');
    process.exit(1);
  }
  const authorizedParties = (process.env.CLERK_AUTHORIZED_PARTIES || '').split(',').map((s) => s.trim()).filter(Boolean);
  const root = path.dirname(fileURLToPath(import.meta.url));
  const port = Number(process.env.PORT) || 4190;
  createSyncServer({ secretKey, authorizedParties, dataDir: process.env.DATA_DIR || path.join(root, 'data') })
    .listen(port, () => console.log(`nooner sync is running on port ${port}`));
}
