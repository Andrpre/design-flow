import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { board } from '../skills/design-ui/scripts/lib/tasks.mjs';
import brandScreen from '../skills/design-ui/ui/screens/brand.mjs';

const CLI = fileURLToPath(new URL('../skills/design-task/scripts/task.mjs', import.meta.url));
function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-'));
  const run = (...a) => { const r = spawnSync(process.execPath, [CLI, ...a], { cwd: root, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
  const ok = (...a) => { const r = run(...a); assert.ok(r.ok, r.out); return r.out; };
  const no = (re, ...a) => { const r = run(...a); assert.ok(!r.ok, `ожидалась ошибка: ${a}`); assert.match(r.out, re); };
  ok('init', '.'); ok('brand', 'new', '--title', 'Орбита'); ok('new', '--title', 'Т', '--kind', 'К', '--id', 't', '--brand', 'orbita');
  const file = path.join(root, 'brands/orbita/brand.md');
  return { root, ok, no, file, md: () => fs.readFileSync(file, 'utf8'), json: () => JSON.parse(fs.readFileSync(path.join(root, 'tasks/t/task.json'), 'utf8')) };
}
const finish = ({ root, ok }) => {
  const dir = path.join(root, 'tasks/t'); fs.writeFileSync(path.join(dir, 'brief.md'), '## Цель\nЦ\n\n## Требования\n- R1: Раз\n');
  fs.mkdirSync(path.join(dir, 'stages/handoff')); fs.writeFileSync(path.join(dir, 'stages/handoff/result.json'), '{"title":"Ф","blocks":[{"type":"list","items":[{"title":"а"}]}]}');
  ok('route', 't', '--stages', 'brief:Бриф, handoff:Передача'); ok('approve', 't'); ok('stage', 't', 'handoff', 'now'); ok('stage', 't', 'handoff', 'done');
};

test('решение задачи становится правилом бренда один раз', () => {
  const { ok, no, md, json } = setup();
  ok('decide', 't', '--text', 'Цены без копеек', '--why', 'так на кассах');
  ok('learn', 'orbita', '--task', 't', '--decision', '1');
  assert.match(md(), /## Правила\n- B1: Цены без копеек\. Почему: так на кассах \(\d{4}-\d\d-\d\d, t\)/); assert.equal(json().decisions[0].rule, 'B1');
  no(/уже в памяти/, 'learn', 'orbita', '--task', 't', '--decision', '1');
  no(/уже записано: B1/, 'learn', 'orbita', '--text', 'цены без копеек.');
  ok('learn', 'orbita', '--text', 'Юристы смотрят три дня', '--special'); assert.match(md(), /## Особенности\n- B2: Юристы/);
  ok('check', 't');
});

test('замена и отмена оставляют историю, номера не повторяются', () => {
  const { ok, no, md, file } = setup();
  ok('learn', 'orbita', '--text', 'Фон тёмный'); ok('learn', 'orbita', '--text', 'Фон светлый', '--instead', 'B1');
  assert.match(md(), /## Правила\n- B2: Фон светлый/); assert.match(md(), /## Больше не действует\n- B1: Фон тёмный.*Вместо него B2/);
  ok('forget', 'orbita', 'B2', '--why', 'ребрендинг'); no(/нет действующего B2/, 'forget', 'orbita', 'B2');
  ok('learn', 'orbita', '--text', 'Фон тёмный'); assert.match(md(), /- B3: Фон тёмный/);
  no(/нет действующего B9/, 'learn', 'orbita', '--text', 'Новое', '--instead', 'B9'); assert.doesNotMatch(md(), /Новое/);
  fs.writeFileSync(file, md().replace('- B3', '- ')); no(/правила пишутся/, 'check', 't');
});

test('бренды не смешиваются', () => {
  const { ok, no, json } = setup();
  ok('brand', 'new', '--title', 'Маяк'); ok('decide', 't', '--text', 'А'); ok('learn', 'orbita', '--task', 't', '--decision', '1');
  no(/не этого бренда/, 'learn', 'mayak', '--task', 't', '--text', 'х'); no(/нет бренда/, 'brand', 'set', 't', 'net'); no(/нет бренда/, 'new', '--title', 'Я', '--kind', 'К', '--brand', '../x');
  ok('new', '--title', 'Д', '--kind', 'К', '--id', 'd'); assert.doesNotMatch(ok('list', '--brand', 'orbita'), /^d:/m);
  ok('brand', 'set', 't', 'mayak'); assert.equal(json().brand, 'mayak'); assert.equal(json().decisions[0].rule, undefined);
});

test('архив: завершённую убрать, вернуть и продолжить', () => {
  const x = setup(), { root, ok, no, json } = x;
  no(/не завершена/, 'archive', 't'); finish(x); ok('decide', 't', '--text', 'Б'); assert.match(ok('close', 't'), /нет в памяти бренда orbita[\s\S]*1\. Б/);
  ok('archive', 't'); assert.match(ok('list'), /Задач пока нет[\s\S]*В архиве: 1/); assert.match(ok('list', '--archive'), /^t: Т/m);
  ok('show', 't'); ok('check', 't');
  for (const a of [['decide', 't', '--text', 'х'], ['stage', 't', 'handoff', 'now'], ['archive', 't']]) no(/в архиве/, ...a);
  no(/уже есть/, 'new', '--title', 'Т', '--kind', 'К', '--id', 't');
  assert.ok(board(root).tasks[0].archivedAt);
  ok('restore', 't'); no(/и так не в архиве/, 'restore', 't'); assert.ok(json().closedAt); ok('stage', 't', 'handoff', 'now'); assert.equal(json().closedAt, null);
});

test('архив: незаконченная возвращается с тем же ходом', () => {
  const { ok, no, json } = setup();
  ok('turn', 't', 'designer', '--text', 'Нарисуйте'); no(/--why/, 'archive', 't', '--anyway');
  const turn = json().turn; ok('archive', 't', '--anyway', '--why', 'отложили до весны'); assert.equal(json().decisions[0].why, 'отложили до весны');
  ok('restore', 't'); assert.deepEqual(json().turn, turn); assert.equal(json().closedAt, null);
});

test('старые правила и старые задачи без новых полей', () => {
  const { root, ok, json } = setup();
  fs.mkdirSync(path.join(root, 'brand')); fs.writeFileSync(path.join(root, 'brand/rules.md'), '# П\n\n- Одна кнопка\n'); assert.match(ok('list'), /Старые общие правила/);
  const t = json(); delete t.brand; delete t.archivedAt; fs.writeFileSync(path.join(root, 'tasks/t/task.json'), JSON.stringify(t)); ok('check', 't'); ok('show', 't'); assert.equal(board(root).tasks[0].brand, null);
});

test('доска показывает память бренда и не пропускает разметку', () => {
  const { root, ok, file, md } = setup();
  ok('learn', 'orbita', '--text', 'Цены <img src=x>', '--why', 'https://x.ru/a');
  fs.writeFileSync(file, md().replace('## Дизайн-система\n', '## Дизайн-система\n- Orbita UI: https://www.figma.com/design/abc\n'));
  const data = board(root), [brand] = data.brands; assert.equal(data.tasks[0].brand, 'orbita'); assert.equal(brand.name, 'Орбита'); assert.deepEqual(brand.sections.map((s) => s.title), ['Дизайн-система', 'Правила']);
  const { main, aside } = brandScreen.render({ brand, data }); assert.doesNotMatch(main, /<img|B1/); assert.match(main, /href="https:\/\/www\.figma\.com\/design\/abc"/); assert.match(main, /Цены &lt;img/); assert.match(aside, /#\/t\/t"/);
});
