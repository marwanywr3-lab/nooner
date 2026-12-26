/* خادم محلي صغير يقدّم مجلد public على جهازك فقط. */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.bcmap': 'application/octet-stream', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf', '.icc': 'application/octet-stream'
};

export function createServer() {
  return http.createServer(async (req, res) => {
    const fail = (code) => { res.writeHead(code); res.end(); };
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') return fail(405);
      const url = new URL(req.url, 'http://localhost');
      const name = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
      const file = path.resolve(publicDir, name);
      const type = TYPES[path.extname(file)];
      if (!type || !file.startsWith(publicDir + path.sep)) return fail(404);
      const data = await readFile(file);
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    } catch (error) {
      fail(error.code === 'ENOENT' ? 404 : 400);
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT) || 4180;
  createServer().listen(port, '127.0.0.1', () => console.log(`nooner is running at http://localhost:${port}`));
}
