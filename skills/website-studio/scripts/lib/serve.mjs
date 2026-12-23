// A tiny local web server for a finished site, so it is looked at the way visitors get it (also below a folder name).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { isDir, isFile } from './util.mjs';

export const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.zip': 'application/zip',
};

/** Serve `root` at http://127.0.0.1:<port><base>. `extra(pathname, res)` may answer first. */
export async function serve(root, { port = 0, base = '/', extra = null } = {}) {
  const home = path.resolve(root);
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (extra?.(pathname, res)) return;
    if (base !== '/' && !pathname.startsWith(base)) { res.writeHead(404); res.end('outside the site'); return; }
    let rel; try { rel = decodeURIComponent(pathname.slice(base.length)); } catch { res.writeHead(400); res.end(); return; }
    let file = path.join(home, rel);
    if (file !== home && !file.startsWith(home + path.sep)) { res.writeHead(403); res.end(); return; }
    if (isDir(file)) {
      if (!pathname.endsWith('/')) { res.writeHead(301, { Location: `${pathname}/` }); res.end(); return; }
      file = path.join(file, 'index.html');
    } else if (!isFile(file) && isFile(`${file}.html`)) file = `${file}.html`;
    let status = 200;
    if (!isFile(file)) { status = 404; file = path.join(home, '404.html'); if (!isFile(file)) { res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found'); return; } }
    const size = fs.statSync(file).size;
    const head = { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' };
    const range = status === 200 && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range && size) {
      const from = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2])); const to = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
      if (from > to) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${from}-${to}/${size}`, 'Content-Length': to - from + 1 });
      fs.createReadStream(file, { start: from, end: to }).pipe(res); return;
    }
    res.writeHead(status, { ...head, 'Content-Length': size });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  const { port: got } = server.address();
  return { origin: `http://127.0.0.1:${got}`, url: `http://127.0.0.1:${got}${base}`, port: got, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(r); }) };
}
