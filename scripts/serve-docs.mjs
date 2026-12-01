/**
 * Serves the docs site the way it's published: docs/ at the root, with the repository's src/ and css/ beside it, so the
 * page loads the components straight from the source.
 * Usage: `npm run docs`, then open the printed URL. Set PORT to change the port.
 * Development only: it serves files from this folder to localhost and nothing else.
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize, posix, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// folders served from the repository root. everything else comes from docs/. the Docs workflow builds the same layout
const shared = ['src', 'css'];
const port = Number(process.env.PORT) || 8080;

const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.md': 'text/markdown; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
};

const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? '/', `http://localhost:${port}`);
    let decoded;
    try {
        decoded = decodeURIComponent(pathname);
    } catch {
        response.writeHead(400, { 'Content-Type': 'text/plain' }).end('Bad request');
        return;
    }

    // resolve inside the served folder only, and never serve dependencies or dot folders like .git
    const sitePath = posix.normalize(decoded.replaceAll('\\', '/'));
    const base = shared.includes(sitePath.split('/')[1]) ? root : join(root, 'docs');
    let filePath = normalize(join(base, sitePath));
    const segments = filePath.slice(base.length).split(sep).filter(Boolean);
    if (!(filePath === join(base, sep) || filePath.startsWith(base + sep)) || segments.some(x => x === 'node_modules' || x.startsWith('.'))) {
        response.writeHead(403).end();
        return;
    }

    try {
        if ((await stat(filePath)).isDirectory()) {
            filePath = join(filePath, 'index.html');
        }
        await stat(filePath);
    } catch {
        response.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found');
        return;
    }

    response.writeHead(200, { 'Content-Type': types[extname(filePath)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(filePath).pipe(response);
});

server.listen(port, '127.0.0.1', () => {
    console.log(`docs at http://localhost:${port}/`);
});
