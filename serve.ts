// Local development server for Apex Circuit (Node 22, standard library only).
// Usage: node serve.ts [--port 8080]

import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = resolve(fileURLToPath(new URL('./game', import.meta.url)));

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

function parsePort(argv: string[]): number {
  const flagIndex = argv.indexOf('--port');
  if (flagIndex === -1) return 8080;
  const candidate = Number(argv[flagIndex + 1]);
  if (Number.isInteger(candidate) && candidate > 0 && candidate < 65536) {
    return candidate;
  }
  return 8080;
}

function handleRequest(req: IncomingMessage, res: ServerResponse): void {
  const parsed = new URL(req.url ?? '/', 'http://127.0.0.1');
  let pathname: string;
  try {
    pathname = decodeURIComponent(parsed.pathname);
  } catch {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (pathname === '/' || pathname.endsWith('/')) {
    pathname += 'index.html';
  }

  const resolvedPath = resolve(join(GAME_ROOT, normalize(pathname)));
  if (resolvedPath !== GAME_ROOT && !resolvedPath.startsWith(GAME_ROOT + sep)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const info = statSync(resolvedPath);
    if (!info.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const contentType = CONTENT_TYPES[extname(resolvedPath).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, {
      'content-type': contentType,
      'content-length': info.size,
      'cache-control': 'no-store',
    });
    createReadStream(resolvedPath).pipe(res);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
}

const port = parsePort(process.argv.slice(2));
const server = createServer(handleRequest);
server.listen(port, '127.0.0.1', () => {
  console.log(`Apex Circuit serving game/ at http://localhost:${port}`);
});
