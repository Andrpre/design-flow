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
import { handler } from './lib/server.mjs';
import { json } from './lib/tasks.mjs';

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

function findRoot() {
  for (let d = path.resolve(o.root || '.'); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'design-flow.json'))) return fs.realpathSync(d);
    if (o.root || d === path.dirname(d)) return fail(o.root ? `${d} не рабочая папка: нет design-flow.json` : 'рабочая папка не найдена. Укажите --root <папка> или начните первую задачу: /design-task');
  }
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
