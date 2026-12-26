import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dr-'));
const run = (script, cwd, ...a) => { const r = spawnSync(process.execPath, [at(script), ...a], { cwd, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const review = (cwd, ...a) => run('../skills/design-review/scripts/review.mjs', cwd, ...a);

// PNG 100 × 100 с фильтрами всех видов: белый фон, полоса #777777 на 10–20 % высоты.
function png(file, { rgba = false } = {}) {
  const n = rgba ? 4 : 3, W = 100, rows = []; let prev = Buffer.alloc(W * n);
  for (let y = 0; y < 100; y++) {
    const cur = Buffer.alloc(W * n, 255); if (y >= 10 && y < 20) for (let x = 0; x < W; x++) if (x % 5 === 0) cur.fill(0x77, x * n, x * n + 3);
    const f = y % 5, out = Buffer.alloc(W * n);
    for (let i = 0; i < cur.length; i++) {
      const a = i >= n ? cur[i - n] : 0, u = prev[i], c = i >= n ? prev[i - n] : 0, p = a + u - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c);
      out[i] = cur[i] - [0, a, u, (a + u) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? u : c][f];
    }
    rows.push(Buffer.from([f]), out); prev = cur;
  }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); return b; };
  const h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(100, 4); h[8] = 8; h[9] = rgba ? 6 : 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]));
}

test('контраст: граница 4,5 не округляется вверх', () => {
  assert.match(review('.', 'contrast', '#000', '#ffffff').out, /^21 : 1/);
  assert.match(review('.', 'contrast', '#777777', '#fff').out, /^4,47 : 1/);
  assert.ok(!review('.', 'contrast', 'red', '#fff').ok);
});

test('region и crop читают PNG со всеми фильтрами', () => {
  const d = tmp();
  for (const rgba of [false, true]) {
    png(path.join(d, 'a.png'), { rgba });
    assert.match(review(d, 'region', 'a.png', '0,8,100,14').out, /фон #FFFFFF, текст #777777, контраст по снимку 4,47/);
    assert.match(review(d, 'region', 'a.png', '0,50,100,10').out, /Один цвет/);
  }
  assert.ok(review(d, 'crop', 'a.png', '0,8,100,14', 'c.png').ok);
  assert.match(review(d, 'diff', 'a.png', 'a.png').out, /одинаковые/); assert.match(review(d, 'diff', 'a.png', 'c.png').out, /Размер снимков разный/);
  assert.match(review(d, 'region', 'c.png', '0,0,100,100').out, /текст #777777/);
  assert.ok(!review(d, 'crop', 'a.png', '0,0,50,50', 'a.png').ok);
  assert.ok(!review(d, 'region', 'a.png', '90,0,20,10').ok);
  assert.match(review(d, 'info', 'a.png').out, /100 × 100 px/);
  assert.match(review(d, 'info', 'a.png', '--print', '25.4x50.8').out, /: 50 dpi/);
});

const F = { image: 'Экран', x: 50, y: 15, title: 'Бледный текст', text: 'Плохо видно', fix: 'Темнее', axis: 'access', basis: 'measured', weight: 'minor', measure: { type: 'contrast', fg: '#A3A3A0', bg: '#fff', value: 2.5, need: 4.5 } };

test('gate отбрасывает недоказанное и объясняет почему', () => {
  const d = tmp(); png(path.join(d, 'a.png')); fs.writeFileSync(path.join(d, 'brief.md'), '- R1: Цена видна\n');
  const cases = [
    [F, null], [{ ...F, x: undefined }, /не указано место/], [{ ...F, measure: { ...F.measure, value: 3.9 } }, /контраст 2,\d+, а не 3,9/],
    [{ ...F, measure: { ...F.measure, fg: '#000', value: 21 } }, /достаточен/], [{ ...F, measure: undefined }, /нет измерения/],
    [{ ...F, basis: 'seen', text: 'Контраст около 2' }, /измерения нет/], [{ ...F, basis: 'seen', text: 'Сливается с фоном' }, null],
    [{ ...F, axis: 'brief', basis: 'brief', req: 'R1' }, null], [{ ...F, axis: 'brief', basis: 'brief', req: 'R9' }, /в брифе нет R9/], [{ ...F, image: 'Другой' }, /неизвестный снимок/],
    [{ ...F, axis: 'ux', basis: 'seen' }, /не назван принцип/], [{ ...F, axis: 'ux', basis: 'seen', rule: 'exit' }, /на каком шаге/], [{ ...F, axis: 'ux', basis: 'seen', rule: 'exit', step: 'Оплата' }, null],
    [{ ...F, axis: 'file', basis: 'seen' }, /не назван слой/], [{ ...F, axis: 'file', basis: 'seen', layer: 'Frame 12' }, null],
    [{ ...F, measure: { type: 'size', value: 48, need: 44, unit: 'px' } }, /не меньше нужного/],
  ];
  for (const [f, re] of cases) {
    fs.writeFileSync(path.join(d, 'f.json'), JSON.stringify({ images: { Экран: 'a.png' }, findings: [f] }));
    const r = review(d, 'gate', 'f.json', '--brief', 'brief.md'); assert.ok(r.ok, r.out);
    assert.match(r.out, re ? /Осталось: 0/ : /Осталось: 1/); if (re) assert.match(r.out, re);
  }
});

test('gate --out пишет результат, который принимает task.mjs, и помнит ответы', () => {
  const d = tmp(), task = (...a) => { const r = run('../skills/design-task/scripts/task.mjs', d, ...a); assert.ok(r.ok, r.out); return r.out; };
  task('init', '.'); task('new', '--title', 'T', '--kind', 'K', '--id', 't');
  const t = path.join(d, 'tasks/t'), out = path.join(t, 'stages/review/result.json');
  fs.writeFileSync(path.join(t, 'brief.md'), '## Цель\nЦ\n\n## Требования\n- R1: Т\n'); fs.mkdirSync(path.join(t, 'stages/layout')); png(path.join(t, 'stages/layout/a.png'));
  task('route', 't', '--stages', 'review:Проверка, handoff:Передача'); task('approve', 't'); task('stage', 't', 'review', 'now');
  const go = (findings, extra) => { fs.writeFileSync(path.join(d, 'f.json'), JSON.stringify({ images: { Экран: path.join(t, 'stages/layout/a.png') }, findings, ...extra })); const r = review(d, 'gate', 'f.json', '--out', out); assert.ok(r.ok, r.out); return r.out; };
  go([], {}); task('check', 't'); assert.match(fs.readFileSync(out, 'utf8'), /Замечаний нет/);
  go([F, { ...F, title: 'Важное', y: 60, weight: 'major' }], { questions: ['Так задумано?'], notSeen: ['Вылеты'] }); task('check', 't');
  const r = JSON.parse(fs.readFileSync(out, 'utf8')); assert.deepEqual(r.blocks[0].items.map((i) => [i.id, i.title]), [['F1', 'Важное'], ['F2', 'Бледный текст']]); assert.equal(r.blocks.length, 3);
  r.blocks[0].items[1].answer = 'keep'; r.blocks[0].items[1].why = 'Второстепенно'; fs.writeFileSync(out, JSON.stringify(r));
  assert.match(go([{ ...F, title: 'Обрезан', axis: 'access', basis: 'seen', x: 51 }]), /Осталось: 1/); // рядом с «так задумано», но другая беда
  fs.writeFileSync(out, JSON.stringify(r));
  assert.match(go([{ ...F, title: 'Текст не читается', x: 51 }, { ...F, title: 'Новое', y: 90 }]), /уже ответил: так задумано/);
  assert.match(fs.readFileSync(out, 'utf8'), /Так задумано\?/); assert.doesNotMatch(fs.readFileSync(out, 'utf8'), /Вылеты/);
  const after = JSON.parse(fs.readFileSync(out, 'utf8')); assert.deepEqual(after.blocks[0].items.map((i) => i.id), ['F1', 'F2', 'F3']); assert.equal(after.blocks[0].items[1].why, 'Второстепенно');
  assert.ok(!review(d, 'answer', out, 'F1', 'later').ok); assert.ok(!review(d, 'answer', out, 'F9', 'fix').ok);
  assert.ok(review(d, 'answer', out, 'F1', 'later', '--why', 'до передачи').ok); assert.ok(review(d, 'answer', out, 'F3', 'fix').ok); task('check', 't');
  task('stage', 't', 'review', 'done');
  fs.writeFileSync(path.join(t, 'export/a.txt'), ''); fs.mkdirSync(path.join(t, 'stages/handoff')); fs.writeFileSync(path.join(t, 'stages/handoff/result.json'), JSON.stringify({ title: 'П', blocks: [{ type: 'files', items: [{ title: 'А', file: 'export/a.txt', ok: true }] }] }));
  task('stage', 't', 'handoff', 'now'); task('stage', 't', 'handoff', 'done');
  const c = run('../skills/design-task/scripts/task.mjs', d, 'close', 't'); assert.ok(!c.ok); assert.match(c.out, /отложено: Важное/); assert.match(c.out, /не подтверждено исправление: Новое/);
  review(d, 'fixed', out, 'F1', 'yes'); review(d, 'fixed', out, 'F3', 'yes');
  assert.match(go([{ ...F, title: 'Новое', y: 90 }]), /Осталось: 1/); // вернувшаяся поломка
  task('close', 't');
});

test('gate складывает черновики двух проверяющих и помнит, кто сделал макет', () => {
  const d = tmp(), out = path.join(d, 'r.json'); png(path.join(d, 'a.png')); png(path.join(d, 'b.png'));
  const put = (f, image, findings, extra) => fs.writeFileSync(path.join(d, f), JSON.stringify({ images: { Экран: image }, findings, ...extra }));
  const shot = { file: 'a.png', from: 'agent' }, ux = { ...F, title: 'Нет пути назад', axis: 'ux', basis: 'seen', rule: 'exit', step: 'Оплата', measure: undefined };
  put('1.json', shot, [F], { notSeen: ['Ошибки'] }); put('2.json', shot, [ux], { questions: ['Так задумано?'], notSeen: ['Ошибки', 'Загрузка'] });
  const r = review(d, 'gate', '1.json', '2.json', '--out', out); assert.ok(r.ok, r.out);
  const { blocks } = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.equal(blocks[0].image.from, 'agent'); assert.deepEqual(blocks[0].items.map((i) => i.axis), ['access', 'ux']); assert.deepEqual(blocks[2].items.map((i) => i.title), ['Ошибки', 'Загрузка']);
  assert.match(review(d, 'gate', '2.json', '--out', out).out, /уже записано как F2/);
  put('2.json', 'b.png', []); assert.match(review(d, 'gate', '1.json', '2.json').out, /в черновиках разный/);
  assert.ok(!review(d, 'gate').ok);
});

test('info видит вылеты и цвет внутри сжатого PDF', () => {
  const d = tmp(), pt = (mm) => (mm * 72) / 25.4;
  const pdf = (f, w, h, ops) => fs.writeFileSync(path.join(d, f), Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj <</MediaBox [0 0 ${pt(w)} ${pt(h)}]>> endobj\n2 0 obj <<>> stream\n`), zlib.deflateSync(Buffer.from(ops)), Buffer.from('\nendstream endobj')]));
  pdf('a.pdf', 303, 426, 'q\n0 .5 1 .2 k\nf'); pdf('b.pdf', 297, 420, 'q\n1 0 .5 rg\nf'); pdf('c.pdf', 297, 420, 'q');
  assert.match(review(d, 'info', 'a.pdf', '--print', '297x420').out, /на 3,0 мм с каждой стороны[\s\S]*цвет внутри: CMYK$/m);
  assert.match(review(d, 'info', 'b.pdf', '--print', '297x420').out, /вылетов нет[\s\S]*цвет внутри: RGB$/m);
  assert.match(review(d, 'info', 'c.pdf').out, /прочитать не удалось/);
});

test('settled убирает отвеченные вопросы и не трогает замечания', () => {
  const d = tmp(), f = path.join(d, 'r.json');
  fs.writeFileSync(f, JSON.stringify({ title: 'П', blocks: [{ type: 'findings', items: [] }, { type: 'list', title: 'Решать дизайнеру', items: [] }, { type: 'list', title: 'Не проверено', items: [] }] }));
  assert.ok(review(d, 'settled', f).ok); assert.deepEqual(JSON.parse(fs.readFileSync(f)).blocks.map((b) => b.title || b.type), ['findings', 'Не проверено']);
});

test('region предупреждает, если контрастнее текста оказался рисунок', () => {
  const d = tmp(), W = 100, row = (y) => Buffer.concat([Buffer.from([0]), ...Array.from({ length: W }, (_, x) => Buffer.from(x < 3 ? [0x3c, 0x85, 0x60] : x > 50 && x % 3 === 0 && y > 20 ? [0x4d, 0x6b, 0x5d] : [0x10, 0x24, 0x1c]))]);
  const chunk = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length); o.write(t, 4, 'latin1'); b.copy(o, 8); return o; }, h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(100, 4); h[8] = 8; h[9] = 2;
  fs.writeFileSync(path.join(d, 'l.png'), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', h), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: 100 }, (_, y) => row(y))))), chunk('IEND', Buffer.alloc(0))]));
  assert.match(review(d, 'region', 'l.png', '0,0,100,100').out, /Внимание[^\n]*#4D6B5D/);
  png(path.join(d, 'a.png')); assert.doesNotMatch(review(d, 'region', 'a.png', '0,8,100,14').out, /Внимание/);
});

test('правило бренда проверяется по номеру, отменённое не считается', () => {
  const d = tmp(), f = { image: 'Э', x: 5, y: 5, title: 'Т', text: 'Т', fix: 'П', axis: 'rules', basis: 'seen', weight: 'minor' };
  fs.writeFileSync(path.join(d, 'e.png'), 'x');
  fs.writeFileSync(path.join(d, 'brand.md'), '# О\n\n## Правила\n- B1: Раз\n- B4: Два\n\n## Особенности\n- B2: Три\n\n## Больше не действует\n- B3: Четыре\n');
  const gate = (req) => { fs.writeFileSync(path.join(d, 'f.json'), JSON.stringify({ images: { Э: path.join(d, 'e.png') }, findings: [{ ...f, req }] })); return review(d, 'gate', 'f.json', '--brand', 'brand.md').out; };
  assert.match(gate('B4'), /Осталось: 1/); assert.match(gate('B2'), /нет действующего правила B2/); assert.match(gate('B3'), /нет действующего правила B3/); assert.match(gate(), /не указано правило/);
});
