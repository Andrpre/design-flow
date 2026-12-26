#!/usr/bin/env node
// Сверяет разбор правок с письмом заказчика и ведёт решения. Без зависимостей, Node.js 18.3+.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const HELP = `Использование: node feedback.mjs <команда>

  gate <черновик.json> [--brief F] --out <result.json>   сверить разбор с письмом и записать круг правок
  list <result.json>                                     все правки и что с ними
  decide <result.json> P1,P3|rest do|ask|no|advice [--why Т] [--means Т]
                                                         решение дизайнера; rest: где решения ещё нет;
                                                         --means: сделать, но иначе, чем просили
  done <result.json> P1,P3 yes|no                        видна ли правка в новом макете, сделано ли дело`;

const fail = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
const { values: o, positionals: [cmd, ...args] } = (() => {
  try { return parseArgs({ allowPositionals: true, options: { brief: { type: 'string' }, out: { type: 'string' }, why: { type: 'string' }, means: { type: 'string' }, help: { type: 'boolean' } } }); } catch (e) { return fail(e.message); }
})();
const text = (f) => { if (!f) fail('укажите файл'); try { return fs.readFileSync(f, 'utf8'); } catch { return fail(`не открывается ${f}`); } };
const json = (f) => { try { return JSON.parse(text(f)); } catch (e) { return fail(`${f}: ${e.message}`); } };
const save = (f, d) => { fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true }); fs.writeFileSync(`${f}.tmp`, JSON.stringify(d, null, 2) + '\n'); fs.renameSync(`${f}.tmp`, f); };
const str = (v) => typeof v === 'string' && v.trim() !== '';
const SAY = { do: 'сделать', ask: 'уточнить', no: 'не делать' }, KIND = ['error', 'change', 'new', 'question', 'errand'];
const rounds = (d) => (d?.blocks || []).filter((b) => b.type === 'feedback');
const all = (d) => rounds(d).flatMap((b) => b.items);

/* Письмо по словам: регистр, ё, кавычки, тире и переносы строк при сверке не важны. */
const words = (s) => [...s.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ w: m[0].toLowerCase().replace(/ё/g, 'е'), at: m.index, end: m.index + m[0].length }));
function find(letter, used, quote) {
  const spans = []; let from = 0;
  for (const part of quote.split(/…|\.{3}/).map(words).filter((p) => p.length)) {
    const hits = []; for (let i = from; i + part.length <= letter.length; i++) if (part.every((x, k) => x.w === letter[i + k].w)) hits.push(i);
    if (!hits.length) return null;
    const i = hits.find((h) => !used[h]) ?? hits[0]; spans.push([i, i + part.length]); from = i + part.length;
  }
  return spans.length ? spans : null;
}
function leftovers(src, ws, used) { // целые фразы и куски от трёх слов, которых нет ни в одной цитате
  const out = [], phrase = []; let n = 0;
  ws.forEach((w, i) => { if (i && /[.!?;\n]/.test(src.slice(ws[i - 1].end, w.at))) n++; phrase.push(n); });
  for (let i = 0; i < ws.length;) {
    if (used[i]) { i++; continue; }
    let j = i; while (j < ws.length && !used[j] && phrase[j] === phrase[i]) j++;
    const whole = (i === 0 || phrase[i - 1] !== phrase[i]) && (j === ws.length || phrase[j] !== phrase[i]);
    if (whole || j - i >= 3) out.push(src.slice(ws[i].at, ws[j - 1].end).replace(/\s+/g, ' '));
    i = j;
  }
  return out;
}

/* Строка с именем автора («Марина (маркетинг):», «[24.12, 10:15] Игорь:») — не просьба. Имена берём из разбора: так «Поменяйте дату:» не потеряется. */
function signed(src, ws, used, names) {
  for (const name of new Set(names.filter(str).map((s) => s.trim()))) {
    const re = new RegExp(`^[ \\t]*(?:\\[[^\\]\\n]*\\][ \\t]*)?${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*:`, 'gimu');
    for (const m of src.matchAll(re)) ws.forEach((w, i) => { if (w.at >= m.index && w.end <= m.index + m[0].length) used[i] = true; });
  }
}

function gate() {
  const file = args[0], d = json(file), e = []; if (!o.out) fail('укажите --out');
  if (!str(d.letter) || !str(d.title)) fail('нужны letter и title');
  const letter = path.resolve(path.dirname(path.resolve(file)), d.letter), src = text(letter), ws = words(src), used = ws.map(() => false);
  if (!ws.length) fail('письмо пустое');
  const old = fs.existsSync(o.out) ? json(o.out) : { title: 'Правки заказчика', blocks: [] }, before = all(old);
  const rel = path.relative(path.dirname(path.resolve(o.out)), letter).split(path.sep).join('/');
  if ((old.letters || []).includes(rel)) fail('это письмо уже разобрано. Новый круг — новый файл письма');
  const reqs = o.brief ? new Set([...text(o.brief).matchAll(/^- (R\d+):/gm)].map((m) => m[1])) : null;
  const arr = (k) => (d[k] === undefined ? [] : Array.isArray(d[k]) ? d[k] : fail(`${k}: нужен список`));
  const items = arr('items'), answers = arr('answers'), liked = arr('liked'), skip = arr('skip');

  const quote = (q, at) => { if (!str(q)) return e.push(`${at}: нет цитаты`); const s = find(ws, used, q); if (!s) return e.push(`${at}: в письме нет слов «${q}»`); s.forEach(([a, b]) => used.fill(true, a, b)); };
  const advice = (i, at, kind = i.kind) => {
    if (!str(i.means)) e.push(`${at}: не сказано, что это значит (means)`);
    if (kind === 'new') { if (i.advice !== undefined) e.push(`${at}: новая работа без совета: брать ли её, решает дизайнер`); } else if (!Object.hasOwn(SAY, i.advice ?? '')) e.push(`${at}: совет бывает do, ask или no`);
    if (i.advice === 'ask' && !str(i.question)) e.push(`${at}: совет «уточнить», а вопроса заказчику нет (question)`);
    if (i.advice === 'no' && !str(i.reason)) e.push(`${at}: совет «не делать» без причины (reason)`);
    if (i.verdict !== undefined || i.done !== undefined) e.push(`${at}: решение принимает дизайнер, в черновике его быть не должно`);
    if (i.req !== undefined && !str(i.req)) e.push(`${at}: req — номер требования или короткое описание`);
    if (/^R\d+$/.test(i.req)) { if (!reqs) e.push(`${at}: спорит с ${i.req}, а бриф не передан (--brief)`); else if (!reqs.has(i.req)) e.push(`${at}: в брифе нет ${i.req}`); }
  };
  items.forEach((i, n) => { const at = `пункт ${n + 1}`; quote(i?.quote, at); if (!i) return; advice(i, at); for (const k of ['also', 'against']) (Array.isArray(i[k]) ? i[k] : []).forEach((q) => quote(q?.quote, at)); if (i.against?.length && i.advice === 'do') e.push(`${at}: заказчики не согласны между собой, а совет «сделать». Нужен ask или no`); if (!KIND.includes(i.kind)) e.push(`${at}: вид просьбы бывает ${KIND.join(', ')}`); });
  answers.forEach((a, n) => { const at = `ответ ${n + 1}`; quote(a?.quote, at); if (!a) return; const was = before.find((p) => p.id === a.id); advice(a, at, was?.kind); if (!was) e.push(`${at}: нет прежней правки ${a.id}`); });
  if (new Set(answers.map((a) => a?.id)).size !== answers.length) e.push('ответы: одна правка указана дважды');
  liked.forEach((q, n) => quote(q, `похвала ${n + 1}`));
  skip.forEach((s, n) => { quote(s?.quote, `пропуск ${n + 1}`); if (!str(s?.why)) e.push(`пропуск ${n + 1}: не сказано, почему`); });

  let n = Math.max(0, ...before.map((p) => +(/^P(\d+)$/.exec(p.id)?.[1] || 0)));
  const fresh = items.map((i) => ({ id: `P${++n}`, ...i }));
  fresh.forEach((i, k) => { if (i.clash === undefined) return; i.clash = (Array.isArray(i.clash) ? i.clash : [i.clash]).map((c) => (c !== k + 1 && fresh[c - 1]?.id) || (e.push(`пункт ${k + 1}: спорит с ${c}, но такого пункта нет`), null)); });
  signed(src, ws, used, [...items.flatMap((i) => [i, ...[i?.also, i?.against].filter(Array.isArray).flat()]), ...answers, ...skip].map((x) => x?.who));
  const lost = leftovers(src, ws, used); if (lost.length) e.push(`не разобрано:\n${lost.map((l) => `    «${l}»`).join('\n')}`);
  if (e.length) fail(`разбор не записан\n  ${e.join('\n  ')}`);
  // Спор взаимный: отметить его у обеих правок.
  fresh.forEach((i) => i.clash?.forEach((id) => { const x = fresh.find((v) => v.id === id); x.clash = [...new Set([...(x.clash || []), i.id])]; }));

  for (const { id, quote: said, ...a } of answers) { const p = before.find((v) => v.id === id); (p.history ||= []).push(Object.fromEntries(['answer', 'means', 'verdict', 'why', 'reason', 'done'].filter((k) => p[k] !== undefined).map((k) => [k, p[k]]))); for (const k of ['verdict', 'why', 'done', 'question', 'reason', 'req']) delete p[k]; Object.assign(p, a, { answer: said }); }
  const blocks = [...old.blocks];
  if (fresh.length) blocks.push({ type: 'feedback', title: d.title, letter: rel, items: fresh });
  const good = 'Нравится заказчику, не трогаем', praise = blocks.find((b) => b.type === 'list' && b.title === good);
  if (liked.length) { const add = liked.map((q) => ({ title: `«${q}»` })); if (praise) praise.items.push(...add); else blocks.push({ type: 'list', title: good, items: add }); }
  if (!blocks.length) blocks.push({ type: 'list', items: [{ title: 'Правок нет' }] });
  save(o.out, { title: old.title, letters: [...(old.letters || []), rel], skipped: [...(old.skipped || []), ...skip], blocks: blocks.filter((b) => !(b.type === 'list' && b.items[0]?.title === 'Правок нет') || blocks.length === 1) });
  console.log(`Записано. Новых правок: ${fresh.length}, ответов по прежним: ${answers.length}`); list();
}

const state = (p) => (p.done === true ? 'сделано' : p.done === false ? 'НЕ СДЕЛАНО' : p.verdict ? { do: 'делаем', ask: 'уточняем', no: 'не делаем' }[p.verdict] : p.kind === 'new' ? 'ЖДЁТ РЕШЕНИЯ: брать ли новую работу' : `ЖДЁТ РЕШЕНИЯ, совет: ${SAY[p.advice] || 'нет'}`);
const against = (p) => (!p.req || p.verdict === 'do' ? '' : /^R\d+$/.test(p.req) ? ` | спорит с ${p.req}` : ` | спорит: ${p.req}`);
const past = (p) => { const h = p.history?.at(-1); return h?.verdict ? ` | раньше решили: ${SAY[h.verdict]}${h.why || h.reason ? `, потому что: ${h.why || h.reason}` : ''}` : ''; };
function list() {
  const d = json(cmd === 'gate' ? o.out : args[0]);
  for (const b of rounds(d)) {
    console.log(`\n${b.title}`);
    for (const p of b.items) console.log(`  ${p.id} [${state(p)}] ${p.who ? `${p.who}: ` : ''}«${p.quote}»${p.answer ? `, затем: «${p.answer}»` : ''} → ${p.means}${against(p)}${p.clash ? ` | спорит с ${p.clash.join(', ')}` : ''}${p.kind === 'new' ? ' | новая работа' : p.kind === 'errand' ? ' | дело вне макета' : ''}${(p.verdict || p.advice) === 'ask' && p.question ? ` | вопрос: ${p.question}` : ''}${p.why ? ` | дизайнер: ${p.why}` : p.reason ? ` | ${p.reason}` : ''}${past(p)}${(p.also || []).map((q) => ` | также ${q.who || ''}: «${q.quote}»`).join('')}${(p.against || []).map((q) => ` | ПРОТИВ ${q.who || ''}: «${q.quote}»`).join('')}`);
  }
  if (d.skipped?.length) console.log(`\nБез действий: ${d.skipped.map((s) => `«${s.quote}» (${s.why})`).join('; ')}`);
}
function change(fn, skipNew) {
  const d = json(args[0]), ps = all(d), ids = args[1] === 'rest' ? ps.filter((p) => !p.verdict && !(skipNew && p.kind === 'new')).map((p) => p.id) : (args[1] || '').split(',').map((s) => s.trim());
  const undecided = () => { const left = ps.filter((p) => !p.verdict); return left.length ? `Без решения: ${left.map((p) => p.id + (p.kind === 'new' ? ' (новая работа, спросите отдельно)' : '')).join(', ')}` : 'Решено всё.'; };
  if (!ids.length) return console.log(undecided());
  const picked = ids.map((id) => ps.find((p) => p.id === id) || fail(`нет правки «${id}»`));
  picked.forEach(fn); save(args[0], d); picked.forEach((p) => console.log(`${p.id}: ${state(p)}`));
  if (cmd === 'decide') console.log(undecided());
}
const COMMANDS = {
  gate, list,
  decide() {
    const v = args[2]; if (!Object.hasOwn(SAY, v ?? '') && v !== 'advice') fail('решение: do, ask, no или advice');
    change((p) => { p.verdict = v === 'advice' ? p.advice : v; if (!p.verdict) fail(`${p.id}: совета нет, нужно решение дизайнера`); if (o.means) p.means = o.means; delete p.done; if (o.why) p.why = o.why; else delete p.why; }, v === 'advice');
  },
  done() { if (!['yes', 'no'].includes(args[2])) fail('укажите yes или no'); if (args[1] === 'rest') fail('перечислите правки, которые проверили'); change((p) => { if (p.verdict !== 'do') fail(`${p.id}: эту правку не решали делать`); p.done = args[2] === 'yes'; }); },
};
if (!cmd || o.help) console.log(HELP); else if (Object.hasOwn(COMMANDS, cmd)) COMMANDS[cmd](); else fail(`нет команды ${cmd}\n\n${HELP}`);
