import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BLOCKS, drawBlocks } from '../skills/design-board/ui/blocks/index.mjs';
import { RULES } from '../skills/design-board/ui/blocks/findings.mjs';
import { SCREENS, screenBy } from '../skills/design-board/ui/screens/index.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const EVIL = '<img src=x onerror=alert(1)>';

test('типы блоков совпадают в проверке, описании формата и на доске', () => {
  const ui = Object.keys(BLOCKS).sort();
  const script = /const BLOCKS = \{\n([\s\S]*?)\n\};/.exec(read('skills/design-task/scripts/task.mjs'))[1];
  assert.deepEqual([...script.matchAll(/(?:^ {2}|\}, )(\w+): \{ (?:need|image)/gm)].map((m) => m[1]).sort(), ui);
  const table = /\| Блок \|[^\n]*\n\|[-| ]+\n((?:\|.*\n)+)/.exec(read('docs/format.md'))[1];
  assert.deepEqual([...table.matchAll(/^\| `(\w+)`/gm)].map((m) => m[1]).sort(), ui);
});

test('каждый блок рисуется и не пропускает чужую разметку', () => {
  const pic = { url: null, label: EVIL, from: 'reference', source: EVIL };
  const item = { ...pic, id: EVIL, title: EVIL, text: EVIL, name: EVIL, idea: EVIL, risk: EVIL, why: EVIL, image: pic, refs: [pic], values: [EVIL], quote: EVIL, also: [{ who: EVIL, quote: EVIL }], means: EVIL, advice: EVIL, reason: EVIL, req: EVIL, clash: [EVIL], who: EVIL, answer: EVIL, fix: EVIL };
  for (const type of Object.keys(BLOCKS)) {
    const html = drawBlocks([{ type, title: EVIL, letterUrl: EVIL, cols: [EVIL], image: pic, items: [item] }]);
    assert.doesNotMatch(html, /class="trouble"/, type); assert.match(html, /&lt;img/, type); assert.doesNotMatch(html, /<img src=x/, type);
  }
});

test('принципы удобства совпадают в отсеве, на доске и в инструкции', () => {
  const keys = Object.keys(RULES).sort(), names = (s) => [...s.matchAll(/'(\w+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(names(/const UX = \[(.*?)\]/.exec(read('skills/design-review/scripts/review.mjs'))[1]), keys);
  assert.deepEqual([...read('skills/design-review/references/ux.md').matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]).sort(), keys);
});

test('незнакомый и сломанный блок не роняют этап', () => {
  const html = drawBlocks([{ type: 'constructor', items: [] }, { type: 'list' }, { type: 'list', items: [{ title: 'Живой' }] }]);
  assert.match(html, /Незнакомый блок/); assert.match(html, /не получилось показать/); assert.match(html, /Живой/);
});

test('свежий круг правок и свежий снимок идут первыми', () => {
  const order = (...b) => [...drawBlocks(b).matchAll(/круг \d|прошлая версия|Список/g)].map((m) => m[0]);
  const round = (n) => ({ type: 'feedback', title: `круг ${n}`, items: [] }), list = { type: 'list', title: 'Список', items: [] };
  assert.deepEqual(order(list, round(1), round(2)), ['круг 2', 'круг 1', 'Список']);
  assert.deepEqual(order(list, round(1)), ['Список', 'круг 1']);
  const shot = { type: 'findings', image: { label: 'Экран' }, items: [] };
  assert.deepEqual(order(shot, shot), ['прошлая версия']);
});

test('разделы рисуют пустую задачу', () => {
  const t = { id: 't', stages: [], sources: [], questions: [], decisions: [], brief: null, turn: null };
  for (const s of SCREENS) assert.ok(s.render(t).parts.every((p) => typeof p.html === 'string' && !/undefined|null/.test(p.html)), s.id);
  assert.equal(screenBy('нет такого'), SCREENS[0]);
});

test('страница подключает все стили', () => {
  const linked = [...read('skills/design-board/ui/index.html').matchAll(/styles\/(\w+\.css)/g)].map((m) => m[1]).sort();
  assert.deepEqual(linked, fs.readdirSync(new URL('../skills/design-board/ui/styles', import.meta.url)).sort());
});
