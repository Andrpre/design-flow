// Сервер доски: только чтение и только для этого компьютера.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ID, board, realInside } from './tasks.mjs';

const UI = fileURLToPath(new URL('../../ui', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };
const SHOW = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8', '.json': 'text/plain; charset=utf-8' };
const PAGE = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export function handler(root, port, touch) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  return (req, res) => {
    const send = (code, body, head = {}) => { res.writeHead(code, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache', ...head }); res.end(req.method === 'HEAD' ? undefined : body); };
    try {
      if (!hosts.has(req.headers.host)) return send(403, 'Чужой адрес'); // сайт не должен читать доску через подмену DNS
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Доска только показывает');
      touch();
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/api/ping') return send(200, JSON.stringify({ app: 'design-ui', pid: process.pid, root }), { 'Content-Type': 'application/json' });
      if (p === '/api/board') {
        const body = JSON.stringify(board(root)), tag = `"${crypto.createHash('sha1').update(body).digest('hex')}"`;
        return req.headers['if-none-match'] === tag ? send(304, undefined, { ETag: tag }) : send(200, body, { ETag: tag, 'Content-Type': 'application/json; charset=utf-8' });
      }
      if (p === '/' || p.startsWith('/ui/')) {
        const f = realInside(UI, p === '/' ? 'index.html' : p.slice(4)); if (!f) return send(404, 'Нет такой страницы');
        return send(200, fs.readFileSync(f), { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': PAGE });
      }
      const m = /^\/(?:files\/([^/]+)|brands\/([^/]+)(?=\/files\/))\/(.+)$/.exec(p), id = m?.[1] || m?.[2]; // у бренда отдаём только files/
      if (m && ID.test(id) && !m[3].split(/[\\/]/).some((s) => s.startsWith('.'))) {
        const f = realInside(path.join(root, m[1] ? 'tasks' : 'brands', id, m[1] ? '' : 'files'), m[1] ? m[3] : m[3].slice(6));
        if (f) {
          const type = SHOW[path.extname(f).toLowerCase()];
          const head = { 'Content-Type': type || 'application/octet-stream', 'Content-Length': fs.statSync(f).size };
          if (!type) head['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(path.basename(f))}`;
          if (type !== 'application/pdf') head['Content-Security-Policy'] = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; sandbox";
          res.writeHead(200, { 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache', ...head });
          return req.method === 'HEAD' ? res.end() : fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
        }
      }
      return send(404, 'Нет такого файла');
    } catch (e) { return res.headersSent ? res.destroy() : send(e instanceof URIError ? 400 : 500, 'Не получилось прочитать'); }
  };
}
