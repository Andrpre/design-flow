import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BLOCKS, dossier, pick } from '../skills/design-ui/ui/core/dossier.mjs';
import { layout } from '../skills/design-ui/ui/core/letter.mjs';
import { SCREENS } from '../skills/design-ui/ui/screens/index.mjs';
import { where } from '../skills/design-ui/ui/shell.mjs';

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const EVIL = '<img src=x onerror=alert(1)>';
const task = (o = {}) => ({ id: 't', title: 'Т', kind: 'К', brand: null, stages: [], sources: [], questions: [], decisions: [], brief: [], request: null, ...o });
const stage = (...blocks) => ({ id: 's', name: 'Этап', status: 'now', blocks });
const draw = (screen, t, o = {}) => { const p = SCREENS[screen].render({ t, d: dossier(t), data: { tasks: [t], brands: [] }, args: [], ...o }); return p.head + p.main + p.aside; };

test('типы блоков совпадают в проверке, описании формата и на доске', () => {
  const ui = Object.keys(BLOCKS).sort();
  const script = /const BLOCKS = \{\n([\s\S]*?)\n\};/.exec(read('skills/design-task/scripts/task.mjs'))[1];
  assert.deepEqual([...script.matchAll(/(?:^ {2}|\}, )(\w+): \{ (?:need|image)/gm)].map((m) => m[1]).sort(), ui);
  const table = /\| Блок \|[^\n]*\n\|[-| ]+\n((?:\|.*\n)+)/.exec(read('docs/format.md'))[1];
  assert.deepEqual([...table.matchAll(/^\| `(\w+)`/gm)].map((m) => m[1]).sort(), ui);
});

test('принципы удобства совпадают в отсеве и в инструкции', () => {
  const names = [.../const UX = \[(.*?)\]/.exec(read('skills/design-review/scripts/review.mjs'))[1].matchAll(/'(\w+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual([...read('skills/design-review/references/ux.md').matchAll(/^\| `(\w+)` \|/gm)].map((m) => m[1]).sort(), names);
});

test('страницы не пропускают чужую разметку', () => {
  const pic = (from) => ({ url: '/x.png', file: EVIL, label: EVIL, from, source: EVIL, hash: from, date: '2026-12-24' });
  const item = { id: EVIL, title: EVIL, text: EVIL, quote: EVIL, means: EVIL, why: EVIL, question: EVIL, answer: EVIL, verdict: 'ask', x: 1, y: 1, file: EVIL };
  const t = task({
    title: EVIL, kind: EVIL, brief: [{ title: EVIL, items: [EVIL] }], questions: [{ to: EVIL, text: EVIL, answer: EVIL }], decisions: [{ date: EVIL, text: EVIL, why: EVIL }], sources: [{ title: EVIL, status: 'waiting', note: EVIL }, { title: EVIL, status: 'link', link: `javascript:${EVIL}` }],
    stages: [stage({ type: 'gallery', items: [pic('agent'), pic('reference')] }, { type: 'findings', image: pic('designer'), items: [item] }, { type: 'findings', items: [item] }, { type: 'feedback', title: EVIL, letter: { url: EVIL, text: `${EVIL} письмо` }, items: [item, { ...item, quote: `нет ${EVIL}` }] }, { type: 'list', title: EVIL, items: [item] }, { type: 'files', items: [item] }, { type: 'compare', items: [pic('agent'), pic('designer')] }, { type: 'directions', items: [{ ...item, name: EVIL, idea: EVIL, risk: EVIL, image: pic('agent') }] }, { type: 'matrix', cols: [EVIL], items: [{ title: EVIL, values: ['yes'] }] }, { type: EVIL, items: [] })],
  });
  const brand = { id: 'b', name: EVIL, sections: [{ title: EVIL, items: [EVIL, `B1: ${EVIL}. Почему: ${EVIL} (2026-12-24)`] }], files: [{ title: EVIL, url: EVIL }], logo: EVIL };
  t.brand = 'b';
  for (const [s, stage] of [['task', 'brief'], ['task', 's'], ['brand']]) { const html = draw(s, t, { brand, stage }); assert.match(html, /&lt;img/, s); assert.doesNotMatch(html, /<img src=x|href="javascript/, s); }
});

test('незнакомый и сломанный блок не роняют страницу', () => {
  const html = draw('task', task({ stages: [stage({ type: 'constructor', items: [] }, { type: 'list' }, { type: 'gallery', items: [null] }, { type: 'list', items: [{ title: 'Живой' }] })] }));
  assert.match(html, /Незнакомый блок/); assert.match(html, /не получилось показать/); assert.match(html, /Живой/);
});

test('пустая задача и пустой бренд рисуются', () => {
  assert.doesNotMatch(draw('task', task()), /undefined|null/);
  assert.doesNotMatch(draw('brand', task(), { brand: { id: 'b', name: 'Б', sections: [], files: [], logo: null } }), /undefined|null/);
});

test('снимки складываются в версии одного макета', () => {
  const pic = (label, hash, date) => ({ label, hash, date, from: 'designer', url: `/${hash}.png` }), f = (title) => ({ title });
  const d = dossier(task({ stages: [stage({ type: 'gallery', items: [pic('Телефон', 'b', '2026-12-24'), pic('Афиша', 'c', '2026-12-24')] }), stage({ type: 'findings', image: pic('Телефон', 'a', '2026-12-20'), items: [f('раз')] }, { type: 'findings', image: pic('Экран', 'b', '2026-12-22'), items: [f('два')] })] }));
  assert.deepEqual(d.shots.map((s) => [s.name, s.versions.map((v) => [v.hash, v.notes.length])]), [['Телефон', [['a', 1], ['b', 1]]], ['Афиша', [['c', 0]]]]);
  const c = dossier(task({ stages: [stage({ type: 'compare', items: [pic('Корзина, было', 'x', '2026-12-25'), pic('Корзина, стало', 'y', '2026-12-24')] })] }));
  assert.deepEqual(c.shots.map((s) => [s.name, s.versions.map((v) => v.hash)]), [['Корзина', ['x', 'y']]]);
});

test('задача открывается на текущем этапе, пустой этап уступает последнему заполненному', () => {
  const list = { type: 'list', items: [{ title: 'x' }] }, st = (id, status, ...blocks) => ({ id, name: id, status, blocks });
  const t = (review, extra = []) => task({ brief: [{ title: 'Цель', items: ['x'] }], stages: [st('brief', 'done'), st('layout', 'done', list), st('review', 'now', ...review), st('handoff', 'next'), ...extra] });
  assert.equal(pick(dossier(t([list]))).id, 'review'); assert.equal(pick(dossier(t([]))).id, 'layout');
  assert.equal(pick(dossier(t([])), 'review').id, 'review'); assert.equal(pick(dossier(t([list])), 'handoff').id, 'review'); assert.equal(pick(dossier(t([list])), 'constructor').id, 'review');
  // этап убрали из маршрута, а результат остался: стоит на своём месте с понятным именем
  assert.deepEqual(dossier(t([list], [st('directions', null, list), st('adapt', null)])).stages.map((s) => s.name), ['brief', 'Направления', 'layout', 'review', 'handoff']);
  assert.equal(pick(dossier(task())).id, 'brief');
});

test('на этапе только его макеты, а версии собраны со всей задачи', () => {
  const pic = (label, hash, date) => ({ label, hash, date, from: 'designer', url: `/${hash}.png` });
  const t = task({ stages: [{ ...stage({ type: 'gallery', items: [pic('Эскиз', 'e', '2026-12-18')] }), id: 'sketches', status: 'done' }, { ...stage({ type: 'gallery', items: [pic('Телефон', 'b', '2026-12-24')] }), id: 'layout' }, { ...stage({ type: 'findings', image: pic('Телефон', 'a', '2026-12-20'), items: [{ title: 'раз' }] }), id: 'review', status: 'next' }] });
  const html = draw('task', t, { stage: 'layout' }); assert.match(html, /b\.png/); assert.match(html, /Раньше[\s\S]*a\.png[\s\S]*1 замечание/); assert.doesNotMatch(html, /e\.png/);
  assert.match(draw('task', t, { stage: 'layout', args: ['shot-1', 'v-1'] }), /Другие версии[\s\S]*b\.png/); assert.match(draw('task', t, { stage: 'layout', args: ['shot-9', 'v-x'] }), /Раньше/);
});

test('решение стоит напротив своей просьбы', () => {
  const text = '# Письмо\nПривет!\n\nЦену крупнее. И добавьте «кадры», так живее.\nПока', p = (quote) => ({ quote });
  const { lines, rest } = layout(text, [p('добавьте кадры'), p('цену крупнее'), p('чего нет')]);
  assert.deepEqual(lines.map((l) => [l.bits.map((b) => b.text).join(''), l.items.map((i) => i.quote)]), [['Письмо', []], ['Привет!', []], ['Цену крупнее.', ['цену крупнее']], ['И добавьте «кадры», так живее.', ['добавьте кадры']], ['Пока', []]]);
  assert.deepEqual(lines[2].bits, [{ text: 'Цену крупнее', mark: true }, { text: '.' }]); assert.deepEqual(rest, [p('чего нет')]);
});

test('адрес ведёт к задаче или бренду, незнакомый — к первой живой задаче', () => {
  const data = { tasks: [task({ id: 'old', archivedAt: 'x' }), task({ id: 'a' }), task({ id: 'b', brand: 'o' })], brands: [{ id: 'o', name: 'О' }] };
  const at = (h) => { const w = where(data, h); return [w.screen, w.t?.id, w.stage, w.brand?.id, ...w.args]; };
  assert.deepEqual(at('#/t/b/layout/shot-2/v-1'), ['task', 'b', 'layout', 'o', 'shot-2', 'v-1']); assert.deepEqual(at('#/b/o'), ['brand', undefined, undefined, 'o']);
  assert.deepEqual(at('#/t/old'), ['task', 'old', undefined, undefined]); assert.deepEqual(at('#b/state'), ['task', 'a', undefined, undefined]);
});

test('пока задач нет, открывается объяснение', () => {
  assert.equal(where({ tasks: [], brands: [] }, '').screen, 'guide'); assert.equal(where({ tasks: [task()], brands: [] }, '#/how').screen, 'guide');
  const said = SCREENS.guide.render().main.match(/\/design-[a-z]+/g); // команды на схеме существуют
  for (const c of said) assert.ok(fs.existsSync(new URL(`../skills${c}/SKILL.md`, import.meta.url)), c);
});

test('страница подключает все стили', () => {
  const linked = [...read('skills/design-ui/ui/index.html').matchAll(/styles\/(\w+\.css)/g)].map((m) => m[1]).sort();
  assert.deepEqual(linked, fs.readdirSync(new URL('../skills/design-ui/ui/styles', import.meta.url)).sort());
});
