import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const run = (s, ...a) => { const r = spawnSync(process.execPath, [at(s), ...a], { encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const board = (...a) => run('../skills/design-ui/scripts/board.mjs', ...a);
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'db-')), T = path.join(root, 'tasks/t');
const task = (...a) => { const r = run('../skills/design-task/scripts/task.mjs', ...a, '--root', root); assert.ok(r.ok, r.out); };
const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); };
// http.request, а не fetch: fetch сам нормализует «..» и не даёт подменить Host.
let port;
const get = (p, { headers = {}, method = 'GET' } = {}) => new Promise((ok, no) => { http.request({ host: '127.0.0.1', port, path: p, method, headers }, (r) => { let b = ''; r.on('data', (c) => { b += c; }).on('end', () => ok({ code: r.statusCode, head: r.headers, body: b })); }).on('error', no).end(); });
const all = async () => JSON.parse((await get('/api/board')).body), data = async () => (await all()).tasks;

test.before(() => {
  assert.ok(!board('start', '--root', root).ok); // не рабочая папка
  spawnSync(process.execPath, [at('../skills/design-task/scripts/task.mjs'), 'init', root]);
  task('new', '--title', 'Задача', '--kind', 'К', '--id', 't');
  put('tasks/t/brief.md', '## Цель\nЦель\n\n## Замысел\n- Билет\n\n## Проверить\n- Экран после оплаты\n\n## Требования\n- R1: Раз (предположение)\n\n## Вкус\n### Так\n- Тихо\n### Не так\n- Громко\n');
  put('tasks/t/stages/layout/a b.png', 'x'); put('tasks/t/.secret', 's'); put('tasks/t/export/p.html', '<script>'); put('tasks/t/export/s.svg', '<svg/>');
  put('tasks/t/stages/layout/result.json', JSON.stringify({ title: 'М', blocks: [{ type: 'gallery', items: [{ file: 'a b.png', label: 'А', from: 'designer' }, { file: '../../../../tools.md', label: 'Б', from: 'designer' }] }] }));
  put('tasks/t/stages/feedback/result.json', JSON.stringify({ blocks: [{ type: 'list', items: [{ title: 'Л' }] }] })); put('tasks/broken/task.json', '{'); fs.symlinkSync(path.join(root, 'tools.md'), path.join(T, 'link.md'));
  task('route', 't', '--stages', 'layout:Макет, handoff:Передача');
  const r = board('start', '--root', root); assert.ok(r.ok, r.out); port = +/:(\d+)\//.exec(r.out)[1];
});
test.after(() => { board('stop', '--root', root); });

test('отдаёт задачи, а битый файл не мешает остальным', async () => {
  const [t, broken] = (await data()).sort((a, b) => !!a.error - !!b.error);
  assert.match(broken.error, /task\.json/);
  assert.deepEqual(t.brief.map((x) => [x.title, ...x.items]), [['Цель', 'Цель'], ['Замысел', 'Билет'], ['Проверить', 'Экран после оплаты'], ['Требования', 'R1: Раз (предположение)'], ['Так', 'Тихо'], ['Не так', 'Громко']]);
  const [a, b] = t.stages[0].blocks[0].items; assert.equal((await get(a.url)).body, 'x'); assert.equal(b.url, null); assert.ok(a.hash && a.date);
  assert.deepEqual(t.stages.map((s) => [s.id, s.status]), [['layout', 'next'], ['handoff', 'next'], ['feedback', null]]); // результат этапа вне маршрута не теряется
});

test('бренды отдаются отдельно, наружу — только их файлы', async () => {
  put('brands/orbita/brand.md', '# Орбита\n\n## Правила\n- B1: Раз\n'); put('brands/orbita/files/логотип.svg', '<svg/>');
  const [b] = (await all()).brands; assert.deepEqual([b.name, b.sections, b.files.length], ['Орбита', [{ title: 'Правила', items: ['B1: Раз'] }], 1]);
  assert.equal((await get(b.logo)).body, '<svg/>');
  for (const p of ['/brands/orbita/brand.md', '/brands/orbita/files/../brand.md', '/brands/orbita/files/..%2fbrand.md', '/brands/orbita/files']) assert.equal((await get(p)).code, 404, p);
});

test('не отдаёт лишнего', async () => {
  for (const p of ['/files/t/../../tools.md', '/files/t/..%2f..%2ftools.md', '/files/t/link.md', '/files/t/.secret', '/files/t/%2e%2e/%2e%2e/tools.md', '/files/broken/../t/.secret', '/ui/../scripts/board.mjs', '/ui/..%2fscripts%2fboard.mjs', '/files/t', '/files/t/export']) assert.equal((await get(p)).code, 404, p);
  assert.equal((await get('/%')).code, 400);
  assert.equal((await get('/api/board', { headers: { host: 'evil.example' } })).code, 403);
  assert.equal((await get('/api/board', { method: 'POST' })).code, 405);
  assert.match((await get('/files/t/export/p.html')).head['content-disposition'], /attachment/);
  assert.match((await get('/files/t/export/s.svg')).head['content-security-policy'], /sandbox/);
});

test('меняется метка версии только вместе с данными', async () => {
  const tag = (await get('/api/board')).head.etag, same = () => get('/api/board', { headers: { 'if-none-match': tag } });
  assert.equal((await same()).code, 304);
  put('tasks/t/stages/layout/a b.png', 'xyz'); assert.equal((await same()).code, 200);
});

test('повторный запуск даёт тот же адрес, stop останавливает', async () => {
  assert.match(board('start', '--root', root).out, new RegExp(`:${port}/`)); assert.match(board('status', '--root', root).out, new RegExp(`:${port}/`));
  assert.match(board('stop', '--root', root).out, /остановлена/); await assert.rejects(get('/')); assert.match(board('status', '--root', root).out, /не запущена/);
});
