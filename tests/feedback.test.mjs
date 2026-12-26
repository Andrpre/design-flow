import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const run = (s, cwd, ...a) => { const r = spawnSync(process.execPath, [fileURLToPath(new URL(s, import.meta.url)), ...a], { cwd, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const fb = (d, ...a) => run('../skills/design-feedback/scripts/feedback.mjs', d, ...a);
const LETTER = 'Добрый день!\nЦвет отличный. Сделайте   логотип\nкрупнее, его ещё не видно, и поменяйте дату на 15 марта.\nИ вообще хочется — «поживее»\n';
const item = (quote, x = {}) => ({ quote, means: 'Что-то', kind: 'change', advice: 'do', ...x });
const DRAFT = { letter: 'l.md', title: 'Круг 1', liked: ['Цвет отличный'], skip: [{ quote: 'Добрый день', why: 'приветствие' }],
  items: [item('Сделайте логотип крупнее, его еще не видно'), item('поменяйте дату на 15 марта', { kind: 'error' }), item('и вообще хочется поживее', { advice: 'ask', question: 'Ярче или с людьми?' })] };
const setup = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fb-')); fs.writeFileSync(path.join(d, 'l.md'), LETTER); fs.writeFileSync(path.join(d, 'brief.md'), '- R1: Дата видна\n'); const gate = (x, ...a) => { fs.writeFileSync(path.join(d, 'd.json'), JSON.stringify(x)); return fb(d, 'gate', 'd.json', '--out', 'r.json', ...a); }; return { d, gate, res: () => JSON.parse(fs.readFileSync(path.join(d, 'r.json'), 'utf8')) }; };

test('цитаты сверяются без оглядки на пробелы, регистр, ё и кавычки', () => {
  const { gate, res } = setup(), r = gate(DRAFT); assert.ok(r.ok, r.out);
  assert.deepEqual(res().blocks[0].items.map((i) => i.id), ['P1', 'P2', 'P3']); assert.equal(res().blocks[1].items[0].title, '«Цвет отличный»');
});

test('пропущенное, выдуманное и недосказанное не проходит', () => {
  const { d, gate } = setup(), but = (f) => { const x = structuredClone(DRAFT); f(x); return x; };
  for (const [x, re, ...a] of [
    [but((x) => x.items.pop()), /не разобрано:\s+«И вообще хочется — «поживее»/], [but((x) => { x.items.splice(1, 1); }), /«и поменяйте дату на 15 марта»/],
    [but((x) => { x.skip = []; }), /«Добрый день»/], [but((x) => { x.items[0].quote = 'Логотип огромный'; }), /в письме нет слов/],
    [but((x) => { delete x.items[2].question; }), /вопроса заказчику нет/], [but((x) => { x.items[0].advice = 'no'; }), /без причины/], [but((x) => { x.items[0].verdict = 'do'; }), /решение принимает дизайнер/],
    [but((x) => { x.items[0].req = 'R1'; }), /бриф не передан/], [but((x) => { x.items[0].req = 'R7'; }), /в брифе нет R7/, '--brief', 'brief.md'], [but((x) => { x.items[0].clash = [7]; }), /такого пункта нет/], [but((x) => { x.answers = [{ id: 'P9', quote: 'поживее', means: 'м', advice: 'do' }]; }), /нет прежней правки P9/],
  ]) { const r = gate(x, ...a); assert.ok(!r.ok, r.out); assert.match(r.out, re); assert.ok(!fs.existsSync(path.join(d, 'r.json'))); }
});

test('спор отмечается у обеих правок, многоточие в цитате допустимо', () => {
  const { gate, res } = setup(), x = structuredClone(DRAFT); x.items[0] = item('Сделайте логотип … его ещё не видно', { req: 'R1', clash: [3] });
  assert.ok(gate(x, '--brief', 'brief.md').ok); assert.deepEqual(res().blocks[0].items.map((i) => i.clash), [['P3'], undefined, ['P1']]);
});

test('имена авторов не считаются просьбами, похвала против просьбы — один пункт', () => {
  const { d, gate, res } = setup(); fs.writeFileSync(path.join(d, 'l.md'), 'Марина (маркетинг):\nЦвет огонь\n\n[24.12, 10:15] Игорь: Давайте синий\n\nПоменяйте дату:\n15 марта');
  const x = { letter: 'l.md', title: 'Круг 1', items: [item('Давайте синий', { who: 'Игорь', advice: 'ask', question: 'Жёлтый или синий?', against: [{ who: 'Марина', quote: 'Цвет огонь' }] }), item('15 марта')] };
  const lost = gate(x); assert.ok(!lost.ok); assert.match(lost.out, /«Поменяйте дату»/); assert.doesNotMatch(lost.out, /«[^»]*(Марина|Игорь)/);
  x.items[1].quote = 'Поменяйте дату: 15 марта'; const r = gate(x); assert.ok(r.ok, r.out); assert.match(r.out, /ПРОТИВ Марина: «Цвет огонь»/); assert.equal(res().blocks[0].items.length, 2);
  x.items[0].advice = 'do'; fs.rmSync(path.join(d, 'r.json')); assert.match(gate(x).out, /не согласны между собой/);
});

test('решения, проверка макета и второй круг', () => {
  const { d, gate, res } = setup(); gate(DRAFT);
  assert.match(fb(d, 'decide', 'r.json', 'P1', 'no', '--why', 'Спорит с датой').out, /Без решения: P2, P3/); assert.match(fb(d, 'decide', 'r.json', 'rest', 'advice').out, /Решено всё/);
  assert.ok(!fb(d, 'done', 'r.json', 'P1', 'yes').ok); assert.ok(!fb(d, 'decide', 'r.json', 'P8', 'do').ok); assert.ok(fb(d, 'done', 'r.json', 'P2', 'yes').ok);
  assert.match(gate(DRAFT).out, /уже разобрано/);
  fs.writeFileSync(path.join(d, 'l1b.md'), 'Логотип всё-таки нужен крупнее'); const b = { letter: 'l1b.md', title: 'Круг 2', answers: [{ id: 'P1', quote: 'Логотип всё-таки нужен крупнее', means: 'Настаивает', advice: 'do' }] };
  assert.match(gate(b).out, /раньше решили: не делать, потому что: Спорит с датой/); assert.match(gate(b).out, /уже разобрано/); fb(d, 'decide', 'r.json', 'P1', 'no', '--why', 'Спорит с датой');
  fs.writeFileSync(path.join(d, 'l2.md'), 'Ярче цвет. Нужен ещё баннер');
  assert.ok(gate({ letter: 'l2.md', title: 'Круг 2', items: [item('Нужен ещё баннер', { kind: 'new', advice: undefined })], answers: [{ id: 'P3', quote: 'Ярче цвет', means: 'Фон ярче', advice: 'do' }] }).ok);
  assert.match(fb(d, 'decide', 'r.json', 'rest', 'advice').out, /Без решения: P4 \(новая работа/); assert.ok(!fb(d, 'decide', 'r.json', 'P4', 'advice').ok);
  const [a, , c] = res().blocks; assert.equal(a.items[0].why, 'Спорит с датой'); assert.equal(a.items[1].done, true);
  assert.deepEqual([a.items[2].answer, a.items[2].means, a.items[2].verdict, a.items[2].question], ['Ярче цвет', 'Фон ярче', 'do', undefined]); assert.equal(c.items[0].id, 'P4');
});

test('задача принимает результат и не закрывается с несделанной правкой', () => {
  const { d } = setup(), task = (...a) => run('../skills/design-task/scripts/task.mjs', d, ...a), ok = (...a) => { const r = task(...a); assert.ok(r.ok, r.out); };
  ok('init', '.'); ok('new', '--title', 'T', '--kind', 'K', '--id', 't'); const t = path.join(d, 'tasks/t'), out = path.join(t, 'stages/feedback/result.json');
  fs.writeFileSync(path.join(t, 'brief.md'), '## Цель\nЦ\n\n## Требования\n- R1: Т\n'); fs.copyFileSync(path.join(d, 'l.md'), path.join(t, 'context/p.md')); fs.writeFileSync(path.join(d, 'd.json'), JSON.stringify({ ...DRAFT, letter: 'tasks/t/context/p.md' }));
  ok('route', 't', '--stages', 'feedback:Правки, handoff:Передача'); ok('approve', 't'); ok('stage', 't', 'feedback', 'now');
  const g = fb(d, 'gate', 'd.json', '--out', out); assert.ok(g.ok, g.out); ok('check', 't'); fb(d, 'decide', out, 'rest', 'advice'); fb(d, 'done', out, 'P1', 'yes'); ok('stage', 't', 'feedback', 'done');
  fs.writeFileSync(path.join(t, 'export/a'), ''); fs.mkdirSync(path.join(t, 'stages/handoff')); fs.writeFileSync(path.join(t, 'stages/handoff/result.json'), JSON.stringify({ title: 'П', blocks: [{ type: 'files', items: [{ title: 'А', file: 'export/a', ok: true }] }] })); ok('stage', 't', 'handoff', 'now'); ok('stage', 't', 'handoff', 'done');
  const c = task('close', 't'); assert.ok(!c.ok); assert.match(c.out, /не подтверждена: поменяйте дату/); assert.match(c.out, /не уточнили: и вообще/); assert.doesNotMatch(c.out, /логотип/);
  fs.rmSync(path.join(t, 'context/p.md')); assert.match(task('check', 't').out, /нет письма/);
});
