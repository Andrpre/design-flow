import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../skills/design/scripts/task.mjs', import.meta.url));
const BRIEF = '# Т\n\n## Цель\nПродать.\n\n## Требования\n- R1: Ясно, что продаём\n';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'df-'));
  const run = (...a) => { const r = spawnSync(process.execPath, [CLI, ...a], { cwd: root, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
  const ok = (...a) => { const r = run(...a); assert.ok(r.ok, r.out); return r.out; };
  const no = (re, ...a) => { const r = run(...a); assert.ok(!r.ok, `ожидалась ошибка: ${a}`); assert.match(r.out, re); };
  ok('init', '.');
  ok('new', '--title', 'Абонемент в кино', '--kind', 'Афиша');
  const dir = path.join(root, 'tasks', 'abonement-v-kino');
  const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), typeof s === 'string' ? s : JSON.stringify(s)); };
  return { root, dir, run, ok, no, put, T: 'abonement-v-kino', json: () => JSON.parse(fs.readFileSync(path.join(dir, 'task.json'), 'utf8')) };
}

test('полный путь от задачи до завершения', () => {
  const { ok, no, put, T, json } = setup();
  put('context/tz.md', 'текст');
  ok('source', T, '--title', 'ТЗ', '--file', 'context/tz.md');
  ok('ask', T, '--to', 'Типография', '--text', 'Вылеты?');
  ok('answer', T, 'q1', '--text', '3 мм');
  ok('route', T, '--stages', 'brief:Бриф, directions:Направления, handoff:Передача');
  no(/сначала бриф/, 'approve', T);
  no(/не подтверждён/, 'stage', T, 'brief', 'now');
  put('brief.md', BRIEF);
  ok('approve', T);
  no(/не закончены: Направления/, 'stage', T, 'handoff', 'now');
  ok('stage', T, 'directions', 'now');
  no(/нет result\.json/, 'stage', T, 'directions', 'done');
  put('stages/directions/a.png', 'x');
  put('stages/directions/result.json', { title: 'Идеи', blocks: [{ type: 'directions', items: [{ name: 'Билет', by: 'agent', idea: 'Предмет', risk: 'Распродажа', image: { file: 'a.png', label: 'Эскиз', from: 'designer' } }] }, { type: 'matrix', cols: ['Билет'], items: [{ title: 'Ясно', values: ['yes'] }] }] });
  ok('stage', T, 'directions', 'done');
  no(/не закончены этапы/, 'close', T);
  put('export/a.pdf', 'x');
  put('stages/handoff/result.json', { title: 'Файлы', blocks: [{ type: 'files', items: [{ file: 'export/a.pdf', title: 'Афиша', ok: true }] }] });
  ok('stage', T, 'handoff', 'now'); ok('stage', T, 'handoff', 'done'); ok('check', T);
  ok('source', T, '--title', 'Тираж', '--waiting');
  no(/не дождались: Тираж/, 'close', T);
  ok('close', T, '--anyway'); ok('check', T); ok('list'); ok('show', T);
  assert.ok(json().closedAt); assert.equal(json().turn, null);
  no(/завершена/, 'turn', T, 'agent', '--text', 'х');
  ok('stage', T, 'directions', 'now');
  assert.deepEqual(json().route.stages.map((s) => s.status), ['done', 'now', 'next']);
  assert.equal(json().closedAt, null);
});

test('смена маршрута хранит пройденное и просит согласия снова', () => {
  const { ok, put, T, json } = setup();
  put('brief.md', BRIEF);
  ok('route', T, '--stages', 'brief:Бриф, handoff:Передача'); ok('approve', T);
  ok('route', T, '--stages', 'brief:Бриф, layout:Макет, handoff:Передача');
  assert.equal(json().route.approved, false);
  assert.deepEqual(json().route.stages.map((s) => s.status), ['done', 'next', 'next']);
  ok('approve', T); ok('route', T, '--stages', 'brief:Бриф, layout:Афиша, сторис и пост, handoff:Передача');
  assert.equal(json().route.approved, true); assert.equal(json().route.stages[1].name, 'Афиша, сторис и пост');
});

test('close называет незаконченное и хвосты сразу', () => {
  const { ok, no, put, T } = setup();
  put('brief.md', BRIEF); ok('route', T, '--stages', 'brief:Бриф, handoff:Передача'); ok('approve', T);
  ok('source', T, '--title', 'Логотип', '--waiting');
  no(/не закончены этапы: Передача[\s\S]*не дождались: Логотип/, 'close', T, '--anyway');
});

test('check ловит картинку без происхождения, чужую без источника и пропавший файл', () => {
  const { ok, no, put, T } = setup();
  put('brief.md', BRIEF); ok('route', T, '--stages', 'refs:Референсы, handoff:Передача');
  put('stages/refs/a.png', 'x');
  const set = (img) => put('stages/refs/result.json', { title: 'Р', blocks: [{ type: 'gallery', items: [img] }] });
  set({ file: 'a.png', label: 'А' }); no(/откуда картинка/, 'check', T);
  set({ file: 'a.png', label: 'А', from: 'reference' }); no(/нужен source/, 'check', T);
  set({ file: 'b.png', label: 'А', from: 'agent' }); no(/нет файла b\.png/, 'check', T);
  set({ file: '../../brief.md', label: 'А', from: 'agent' }); no(/не картинка/, 'check', T);
  set({ file: '../../../../tools.md', label: 'А', from: 'agent' }); no(/нет файла/, 'check', T);
  put('context/old.png', 'x'); set({ file: '../../context/old.png', label: 'А', from: 'designer' }); ok('check', T);
  set({ file: 'a.png', label: 'А', from: 'agent' }); ok('check', T);
  put('stages/refs/result.json', '{'); no(/result\.json/, 'check', T);
});

test('ошибочную запись можно убрать, причина решения необязательна', () => {
  const { ok, no, T, json } = setup();
  ok('decide', T, '--text', 'А'); ok('decide', T, '--text', 'Б', '--why', 'в');
  ok('remove', T, 'decision', '1');
  assert.deepEqual(json().decisions.map((d) => [d.text, d.why]), [['Б', 'в']]);
  ok('ask', T, '--to', 'К', '--text', '1'); ok('ask', T, '--to', 'К', '--text', '2'); ok('remove', T, 'question', 'q1'); ok('ask', T, '--to', 'К', '--text', '3');
  assert.deepEqual(json().questions.map((q) => q.id), ['q2', 'q3']);
  no(/не найдено/, 'remove', T, 'decision', '9');
});

test('понятные отказы', () => {
  const { no, ok, T, root } = setup();
  no(/уже есть/, 'new', '--title', 'Абонемент в кино', '--kind', 'К');
  no(/последним идёт handoff/, 'route', T, '--stages', 'brief:Бриф, layout:Макет');
  no(/неверное имя/, 'show', '../x');
  no(/нет задачи/, 'show', 'net');
  no(/нет файла/, 'source', T, '--title', 'Т', '--file', '../../tools.md');
  no(/чей ход/, 'turn', T, 'kto', '--text', 'х');
  no(/нет команды/, 'constructor');
  fs.writeFileSync(path.join(root, 'tools.md'), 'моё'); fs.rmSync(path.join(root, 'design-flow.json')); ok('init', '.');
  assert.equal(fs.readFileSync(path.join(root, 'tools.md'), 'utf8'), 'моё');
});

test('копия формата в скилле совпадает с docs/format.md', () => {
  const at = (p) => fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
  assert.equal(at('../skills/design/references/format.md'), at('../docs/format.md'));
});
