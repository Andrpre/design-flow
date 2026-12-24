#!/usr/bin/env node
// Доска задач design-flow: читает рабочую папку и показывает её в браузере. Ничего в ней не меняет.
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HELP = `Использование: node board.mjs <команда> [--root <папка>]

  start [--port 4870] [--open]   запустить в фоне и напечатать адрес; --open откроет браузер
  status                         запущена ли доска
  stop                           остановить
  serve [--port 4870]            запустить в этом окне

Рабочая папка ищется от текущей вверх. Доска видна только с этого компьютера
и выключается сама, если её не открывали три часа.`;

const fail = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
const { values: o, positionals: [cmd] } = (() => {
  try { return parseArgs({ allowPositionals: true, options: { root: { type: 'string' }, port: { type: 'string' }, open: { type: 'boolean' }, help: { type: 'boolean' } } }); } catch (e) { return fail(e.message); }
})();
const PORT = Number(o.port ?? 4870);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65500) fail('--port: число от 1024 до 65500');
const UI = fileURLToPath(new URL('../ui', import.meta.url));

function findRoot() {
  for (let d = path.resolve(o.root || '.'); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'design-flow.json'))) return fs.realpathSync(d);
    if (o.root || d === path.dirname(d)) return fail(o.root ? `${d} не рабочая папка: нет design-flow.json` : 'рабочая папка не найдена. Укажите --root <папка> или начните первую задачу: /design');
  }
}

/* Чтение задач. Любая поломка — это сообщение на доске, а не падение. */
const ID = /^[a-z0-9][a-z0-9-]*$/;
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v.filter(obj) : []);
const json = (f) => { const v = JSON.parse(fs.readFileSync(f, 'utf8')); if (!obj(v)) throw new Error('ожидается объект'); return v; };

function realInside(dir, f) { // настоящий путь файла внутри папки задачи или null
  try { const r = fs.realpathSync(path.resolve(dir, f)), d = fs.realpathSync(dir); return r.startsWith(d + path.sep) && fs.statSync(r).isFile() ? r : null; } catch { return null; }
}
function fileUrl(id, dir, f, base = dir) {
  if (typeof f !== 'string' || !f) return null;
  const rel = path.relative(dir, path.resolve(base, f)), real = realInside(dir, rel);
  if (!real || rel.split(path.sep).some((p) => p.startsWith('.'))) return null;
  const s = fs.statSync(real); // метка версии: заменили файл — браузер возьмёт новый
  return `/files/${id}/${rel.split(path.sep).map(encodeURIComponent).join('/')}?v=${Math.round(s.mtimeMs)}-${s.size}`;
}

function brief(dir) {
  let text; try { text = fs.readFileSync(path.join(dir, 'brief.md'), 'utf8'); } catch { return null; }
  const p = {}; let h2 = '', h3 = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(), a = /^##\s+(.+)$/.exec(line), b = /^###\s+(.+)$/.exec(line);
    if (a) { h2 = a[1]; h3 = ''; } else if (b) h3 = b[1]; else if (line && h2) (p[h3 ? `${h2}/${h3}` : h2] ||= []).push(line);
  }
  const items = (k) => (p[k] || []).map((l) => l.replace(/^[-*]\s+/, ''));
  return {
    goal: (p['Цель'] || []).join(' '), yes: items('Вкус/Так'), no: items('Вкус/Не так'), limits: items('Границы'),
    reqs: items('Требования').map((l, i) => { const m = /^(R\d+):\s*(.*)$/.exec(l), t = m ? m[2] : l; return { id: m ? m[1] : String(i + 1), text: t.replace(/\s*\(предположение\)\.?$/i, ''), guess: /\(предположение\)\.?$/i.test(t) }; }),
  };
}

function result(id, dir, stage) {
  const base = path.join(dir, 'stages', stage), file = path.join(base, 'result.json');
  if (!ID.test(stage) || !fs.existsSync(file)) return {};
  let r; try { r = json(file); } catch (e) { return { error: e.message }; }
  const image = (i) => (obj(i) ? { ...i, from: i.from || 'designer', url: fileUrl(id, dir, i.file, base) } : undefined);
  const blocks = list(r.blocks).map((b) => ({
    ...b, letterUrl: fileUrl(id, dir, b.letter, base), cols: Array.isArray(b.cols) ? b.cols : [], image: image(b.image),
    items: list(b.items).map((i) => (['gallery', 'compare'].includes(b.type) ? image(i) : b.type === 'files' ? { ...i, url: fileUrl(id, dir, i.file) } : b.type === 'directions' ? { ...i, image: image(i.image), refs: list(i.refs).map(image) } : i)),
  }));
  return { result: { title: r.title, blocks } };
}

function task(root, id) {
  const dir = path.join(root, 'tasks', id);
  let t; try { t = json(path.join(dir, 'task.json')); } catch (e) { return { id, error: `task.json: ${e.code === 'ENOENT' ? 'файла нет' : e.message}` }; }
  if (t.format !== 1) return { id, title: t.title, error: `Формат ${t.format} новее, чем эта доска. Обновите скилл design-board.` };
  const stages = list(t.route?.stages).map((s) => ({ id: String(s.id), name: s.name || s.id, status: s.status, ...result(id, dir, String(s.id)) }));
  // Обложка: последняя работа дизайнера или агента, не референс.
  const shots = stages.flatMap((s) => (s.result?.blocks || []).flatMap((b) => [b.image, ...b.items.flatMap((i) => (i.url && i.from ? [i] : i.image && i.verdict !== 'rejected' ? [i.image] : []))])).filter((i) => i?.url && i.from !== 'reference');
  return {
    id, title: t.title, kind: t.kind, turn: obj(t.turn) ? t.turn : null, approved: t.route?.approved === true, closedAt: t.closedAt || null, updatedAt: t.updatedAt || '',
    cover: shots.at(-1)?.url || null, stages, brief: brief(dir), questions: list(t.questions), decisions: list(t.decisions),
    sources: list(t.sources).map((s) => ({ ...s, url: fileUrl(id, dir, s.file) })),
  };
}
function board(root) {
  let ids = []; try { ids = fs.readdirSync(path.join(root, 'tasks')).filter((n) => ID.test(n) && fs.statSync(path.join(root, 'tasks', n)).isDirectory()); } catch { /* задач ещё нет */ }
  const rank = (t) => (t.closedAt ? 3 : t.turn?.who === 'designer' ? 0 : t.error ? 1 : 2);
  const tasks = ids.map((id) => { try { return task(root, id); } catch (e) { return { id, error: e.message }; } });
  return { tasks: tasks.sort((a, b) => rank(a) - rank(b) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || a.id.localeCompare(b.id)) };
}

/* Сервер */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2' };
const SHOW = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/plain; charset=utf-8', '.json': 'text/plain; charset=utf-8' };
const PAGE = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

function handler(root, port, touch) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  return (req, res) => {
    const send = (code, body, head = {}) => { res.writeHead(code, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', 'Cache-Control': 'no-cache', ...head }); res.end(req.method === 'HEAD' ? undefined : body); };
    try {
      if (!hosts.has(req.headers.host)) return send(403, 'Чужой адрес'); // сайт не должен читать доску через подмену DNS
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Доска только показывает');
      touch();
      const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p === '/api/ping') return send(200, JSON.stringify({ app: 'design-board', pid: process.pid, root }), { 'Content-Type': 'application/json' });
      if (p === '/api/board') {
        const body = JSON.stringify(board(root)), tag = `"${crypto.createHash('sha1').update(body).digest('hex')}"`;
        return req.headers['if-none-match'] === tag ? send(304, undefined, { ETag: tag }) : send(200, body, { ETag: tag, 'Content-Type': 'application/json; charset=utf-8' });
      }
      if (p === '/' || p.startsWith('/ui/')) {
        const f = realInside(UI, p === '/' ? 'index.html' : p.slice(4)); if (!f) return send(404, 'Нет такой страницы');
        return send(200, fs.readFileSync(f), { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': PAGE });
      }
      const m = /^\/files\/([^/]+)\/(.+)$/.exec(p);
      if (m && ID.test(m[1]) && !m[2].split(/[\\/]/).some((s) => s.startsWith('.'))) {
        const f = realInside(path.join(root, 'tasks', m[1]), m[2]);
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
function serve(root) {
  let last = Date.now();
  const attempt = (port) => {
    const s = http.createServer(handler(root, port, () => { last = Date.now(); }));
    s.on('error', (e) => { if (e.code === 'EADDRINUSE' && port < PORT + 20) attempt(port + 1); else fail(e.message); });
    s.listen(port, '127.0.0.1', () => { fs.writeFileSync(note(root), JSON.stringify({ port }), { mode: 0o600 }); console.log(`http://127.0.0.1:${port}/`); });
  };
  attempt(PORT);
  setInterval(() => { if (Date.now() - last > 3 * 3600e3) process.exit(0); }, 60e3).unref();
}

/* Запуск в фоне: помним порт, а чей это процесс, спрашиваем у него самого. */
const note = (root) => path.join(os.tmpdir(), `design-board-${crypto.createHash('sha1').update(root).digest('hex').slice(0, 12)}.json`);
async function running(root) {
  try {
    const { port } = json(note(root));
    const r = await (await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1500) })).json();
    return r.app === 'design-board' && r.root === root ? { url: `http://127.0.0.1:${port}/`, pid: r.pid } : null;
  } catch { return null; }
}
const show = (url) => { const [c, a] = { darwin: ['open', [url]], win32: ['cmd', ['/c', 'start', '', url]] }[process.platform] || ['xdg-open', [url]]; spawn(c, a, { detached: true, stdio: 'ignore' }).on('error', () => console.log('Браузер сам не открылся, откройте адрес вручную.')).unref(); };

const COMMANDS = {
  serve: () => serve(findRoot()),
  async start() {
    const root = findRoot(); let b = await running(root);
    if (!b) {
      spawn(process.execPath, [fileURLToPath(import.meta.url), 'serve', '--root', root, '--port', String(PORT)], { detached: true, stdio: 'ignore', windowsHide: true, cwd: os.tmpdir() }).unref();
      for (let i = 0; i < 50 && !b; i++) { await new Promise((r) => { setTimeout(r, 100); }); b = await running(root); }
      if (!b) fail('доска не запустилась. Запустите board.mjs serve, чтобы увидеть причину');
    }
    console.log(`Доска: ${b.url}`); if (o.open) show(b.url);
  },
  async status() { const b = await running(findRoot()); console.log(b ? `Доска: ${b.url}` : 'Доска не запущена'); },
  async stop() { const root = findRoot(), b = await running(root); if (b) process.kill(b.pid); fs.rmSync(note(root), { force: true }); console.log(b ? 'Доска остановлена' : 'Доска не запущена'); },
};
if (!cmd || o.help) console.log(HELP); else if (Object.hasOwn(COMMANDS, cmd)) await COMMANDS[cmd](); else fail(`нет команды ${cmd}\n\n${HELP}`);
