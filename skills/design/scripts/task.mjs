#!/usr/bin/env node
// Состояние задач design-flow. Единственный, кто пишет task.json. Формат: ../references/format.md.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const HELP = `Использование: node task.mjs <команда> [задача] [параметры]

  init <папка>                                   создать рабочую папку
  list                                           все задачи и чей ход
  new --title T --kind K [--id ID]               создать задачу
  show <задача>                                  состояние задачи
  turn <задача> designer|agent|others --text T [--say S]
  route <задача> --stages "id:Название, …"       предложить маршрут (последний этап: handoff)
  approve <задача>                               дизайнер подтвердил бриф и маршрут
  stage <задача> <этап> now|done                 начать или закончить этап
  source <задача> --title T [--file F | --link L | --waiting] [--note N]
                                                 тот же --title заменяет запись
  ask <задача> --to КОМУ --text T                вопрос другому человеку
  answer <задача> <вопрос> --text T              ответ на вопрос
  decide <задача> --text T [--why W]             записать решение
  remove <задача> decision <номер> | question <id> | source <название>
  check <задача>                                 сверить папку с форматом
  close <задача> [--anyway]                      завершить; --anyway, если дизайнер знает о хвостах

Рабочая папка ищется от текущей вверх. Можно указать: --root <папка>.`;

const WHO = { designer: 'ход дизайнера', agent: 'работает агент', others: 'ждём других' };
const fail = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
const { values: o, positionals } = (() => {
  const opt = Object.fromEntries(['title', 'kind', 'id', 'text', 'say', 'stages', 'file', 'link', 'note', 'to', 'why', 'root'].map((k) => [k, { type: 'string' }]));
  try { return parseArgs({ allowPositionals: true, options: { ...opt, waiting: { type: 'boolean' }, anyway: { type: 'boolean' }, help: { type: 'boolean' } } }); } catch (e) { return fail(e.message); }
})();
const [cmd, ...args] = positionals;
const need = (...keys) => keys.forEach((k) => { if (!o[k]?.trim()) fail(`нужен параметр --${k}`); });

const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fail(`${f}: ${e.message}`); } };
const write = (f, data) => { const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n'); fs.renameSync(tmp, f); };

function findRoot() {
  if (o.root) { const r = path.resolve(o.root); return fs.existsSync(path.join(r, 'design-flow.json')) ? r : fail(`${r} не рабочая папка: нет design-flow.json`); }
  for (let d = process.cwd(); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'design-flow.json'))) return d;
    if (d === path.dirname(d)) return fail('рабочая папка не найдена. Создайте её: task.mjs init <папка>, или укажите --root');
  }
}
const ID = /^[a-z0-9][a-z0-9-]*$/;
const open = () => {
  if (!args[0]) fail('укажите задачу');
  if (!ID.test(args[0])) fail(`неверное имя задачи: ${args[0]}`);
  const dir = path.join(findRoot(), 'tasks', args[0]), file = path.join(dir, 'task.json');
  if (!fs.existsSync(file)) fail(`нет задачи ${args[0]}. Список: task.mjs list`);
  return { dir, file, t: read(file) };
};
const save = ({ file, t }, msg) => { t.updatedAt = new Date().toISOString(); write(file, t); console.log(msg); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const inside = (dir, f) => { const r = path.relative(dir, path.resolve(dir, f)); return r && !r.startsWith('..') && !path.isAbsolute(r); };
const isFile = (dir, f) => typeof f === 'string' && inside(dir, f) && fs.existsSync(path.resolve(dir, f)) && fs.statSync(path.resolve(dir, f)).isFile();

const RU = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slug = (s) => [...s.toLowerCase()].map((c) => RU[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '');

function brief(dir) {
  const f = path.join(dir, 'brief.md');
  if (!fs.existsSync(f)) return null;
  const parts = {}; let cur = null;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const h = line.match(/^##\s+(.+?)\s*$/);
    if (h) parts[cur = h[1]] = []; else if (cur && line.trim()) parts[cur].push(line.trim());
  }
  return parts;
}
function briefErrors(dir) {
  const b = brief(dir), e = [];
  if (!b) return ['нет brief.md'];
  if (!b['Цель']?.length) e.push('brief.md: пустой раздел «Цель»');
  const ids = (b['Требования'] || []).map((l) => l.match(/^- (R\d+): \S/)?.[1]);
  if (!ids.length) e.push('brief.md: нет требований');
  if (ids.includes(undefined)) e.push('brief.md: требования пишутся строками «- R1: текст»');
  if (new Set(ids).size !== ids.length) e.push('brief.md: номера требований повторяются');
  return e;
}

// Обязательные поля блоков и допустимые значения.
const str = (v) => typeof v === 'string' && v.trim() !== '';
const oneOf = (...a) => Object.assign((v) => a.includes(v), { hint: a.join(' | ') });
const BLOCKS = {
  list: { need: { title: str } },
  directions: { need: { name: str, by: oneOf('designer', 'agent'), idea: str, risk: str }, may: { verdict: oneOf('chosen', 'partly', 'rejected') } },
  matrix: { need: { title: str, values: Array.isArray } },
  gallery: { image: true }, compare: { image: true },
  findings: { need: { title: str, text: str, weight: oneOf('major', 'minor') }, may: { answer: oneOf('fix', 'keep', 'later'), axis: oneOf('brief', 'rules', 'access', 'craft'), basis: oneOf('measured', 'seen', 'brief'), fixed: oneOf(true, false), x: pct, y: pct } },
  feedback: { need: { quote: str, means: str }, may: { verdict: oneOf('do', 'ask', 'no'), advice: oneOf('do', 'ask', 'no'), kind: oneOf('error', 'change', 'new', 'question', 'errand'), done: oneOf(true, false) } },
  files: { need: { file: str, title: str, ok: (v) => typeof v === 'boolean' } },
};
function pct(v) { return typeof v === 'number' && v >= 0 && v <= 100; }
pct.hint = 'число от 0 до 100';

function resultErrors(taskDir, id) {
  const dir = path.join(taskDir, 'stages', id), f = path.join(dir, 'result.json'), e = [];
  if (!fs.existsSync(f)) return [`stages/${id}: нет result.json`];
  let r; try { r = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (x) { return [`stages/${id}/result.json: ${x.message}`]; }
  const bad = (m) => e.push(`stages/${id}/result.json: ${m}`);
  const image = (i, at) => {
    if (!i || !str(i.file) || !str(i.label)) return bad(`${at}: у картинки нужны file и label`);
    if (!isFile(taskDir, path.relative(taskDir, path.resolve(dir, i.file)))) bad(`${at}: нет файла ${i.file}`);
    else if (!/\.(png|jpe?g|webp|gif|svg|avif)$/i.test(i.file)) bad(`${at}: ${i.file} не картинка`);
    if (!['designer', 'agent', 'reference', 'generator'].includes(i.from)) bad(`${at}: не указано, откуда картинка (from)`);
    if (['reference', 'generator'].includes(i.from) && !str(i.source)) bad(`${at}: для ${i.from} нужен source`);
  };
  if (!r || typeof r !== 'object' || !str(r.title)) bad('нет title');
  if (!Array.isArray(r?.blocks) || !r.blocks.length) { bad('нет блоков'); return e; }
  r.blocks.forEach((b, n) => {
    const at = `блок ${n + 1} (${b?.type})`, spec = Object.hasOwn(BLOCKS, b?.type ?? '') && BLOCKS[b.type];
    if (!spec) return bad(`${at}: неизвестный тип. Есть: ${Object.keys(BLOCKS).join(', ')}`);
    if (!Array.isArray(b.items) || !b.items.length) return bad(`${at}: пустой items`);
    if (b.type === 'findings' && b.image) image(b.image, at);
    if (b.type === 'feedback' && b.letter && !isFile(taskDir, path.relative(taskDir, path.resolve(dir, b.letter)))) bad(`${at}: нет письма ${b.letter}`);
    if (b.type === 'compare' && b.items.length !== 2) bad(`${at}: нужны ровно две картинки`);
    b.items.forEach((it, k) => {
      const p = `${at}, пункт ${k + 1}`;
      if (!it || typeof it !== 'object') return bad(`${p}: ожидается объект`);
      if (spec.image) return image(it, p);
      for (const [key, ok] of Object.entries(spec.need)) if (!ok(it[key])) bad(`${p}: поле ${key} ${it[key] === undefined ? 'обязательно' : 'неверно'}${ok.hint ? ` (${ok.hint})` : ''}`);
      for (const [key, ok] of Object.entries(spec.may || {})) if (it[key] !== undefined && !ok(it[key])) bad(`${p}: поле ${key} неверно (${ok.hint})`);
      if (b.type === 'matrix' && Array.isArray(it.values)) {
        if (it.values.length !== b.cols?.length) bad(`${p}: значений ${it.values.length}, столбцов ${b.cols?.length ?? 0}`);
        if (it.values.some((v) => !['yes', 'weak', 'no', 'unseen'].includes(v))) bad(`${p}: значения только yes, weak, no, unseen`);
      }
      if (b.type === 'directions') { if (it.image) image(it.image, p); (Array.isArray(it.refs) ? it.refs : []).forEach((x, j) => image(x, `${p}, референс ${j + 1}`)); }
      if (b.type === 'files' && str(it.file) && !isFile(taskDir, it.file)) bad(`${p}: нет файла ${it.file}`);
    });
  });
  return e;
}

function check(dir, t) {
  const e = [], st = t.route?.stages || [];
  if (t.format !== 1) e.push(`task.json: формат ${t.format}, скрипт знает только 1`);
  if (!str(t.title) || !str(t.kind)) e.push('task.json: нужны title и kind');
  if (!t.closedAt && (!WHO[t.turn?.who] || !str(t.turn?.text))) e.push('task.json: не указано, чей ход');
  if (st.filter((s) => s.status === 'now').length > 1) e.push('task.json: сейчас может идти только один этап');
  for (const s of t.sources || []) if (s.status === 'saved' && !isFile(dir, s.file)) e.push(`материал «${s.title}»: нет файла ${s.file}`);
  if (st.length || fs.existsSync(path.join(dir, 'brief.md'))) e.push(...briefErrors(dir));
  for (const s of st) if (s.id !== 'brief' && (s.status === 'done' || fs.existsSync(path.join(dir, 'stages', s.id, 'result.json')))) e.push(...resultErrors(dir, s.id));
  return e;
}

const COMMANDS = {
  init() {
    const dir = path.resolve(args[0] || fail('укажите папку'));
    if (fs.existsSync(path.join(dir, 'design-flow.json'))) return console.log(`Рабочая папка уже есть: ${dir}`);
    for (const d of ['brand', 'tasks']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    const put = (f, s) => { if (!fs.existsSync(path.join(dir, f))) fs.writeFileSync(path.join(dir, f), s); };
    put('brand/rules.md', '# Правила бренда\n\nОбщие для всех задач. Пополняются, когда решение повторяется.\n');
    put('tools.md', '# Инструменты\n\nЕщё не настроены. Всё можно сделать вручную.\n');
    write(path.join(dir, 'design-flow.json'), { format: 1 });
    console.log(`Рабочая папка создана: ${dir}`);
  },
  list() {
    const root = findRoot(), dir = path.join(root, 'tasks');
    const all = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'task.json'))).map((d) => read(path.join(dir, d, 'task.json'))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    console.log(`Рабочая папка: ${root}`);
    if (!all.length) console.log('Задач пока нет.');
    for (const t of all) console.log(`${t.id}: ${t.title}. ${t.closedAt ? 'Завершена' : `${WHO[t.turn.who]}: ${t.turn.text}`}`);
  },
  new() {
    need('title', 'kind');
    const id = o.id || slug(o.title);
    if (!ID.test(id)) fail('не вышло составить имя папки, задайте --id латиницей');
    const dir = path.join(findRoot(), 'tasks', id);
    if (fs.existsSync(dir)) fail(`папка ${id} уже есть. Задайте другой --id`);
    for (const d of ['context', 'stages', 'export']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    const now = new Date().toISOString();
    write(path.join(dir, 'task.json'), { format: 1, id, title: o.title, kind: o.kind, turn: { who: 'agent', text: 'Собирает контекст', say: null }, route: { approved: false, stages: [] }, sources: [], questions: [], decisions: [], createdAt: now, updatedAt: now, closedAt: null });
    console.log(`Задача создана: ${id}\n${dir}`);
  },
  show() {
    const { dir, t } = open(), mark = { done: '[x]', now: '[>]', next: '[ ]' };
    console.log([`${t.title} (${t.kind})`, dir, t.closedAt ? 'Завершена' : `${WHO[t.turn.who]}: ${t.turn.text}`,
      '', `Маршрут${t.route.stages.length ? (t.route.approved ? '' : ' (не подтверждён)') : ': ещё не предложен'}`, ...t.route.stages.map((s) => `  ${mark[s.status]} ${s.id}: ${s.name}`),
      '', 'Материалы', ...t.sources.map((s) => `  ${s.title}: ${s.file || s.link || 'ждём'}${s.note ? `. ${s.note}` : ''}`),
      '', 'Открытые вопросы', ...t.questions.filter((q) => q.answer === null).map((q) => `  ${q.id}. ${q.to}: ${q.text}`),
      '', 'Решения', ...t.decisions.map((d, i) => `  ${i + 1}. ${d.date}. ${d.text}${d.why ? `. Почему: ${d.why}` : ''}`)].join('\n'));
  },
  turn() {
    const x = open(); need('text');
    if (!WHO[args[1]]) fail(`чей ход: ${Object.keys(WHO).join(' | ')}`);
    if (x.t.closedAt) fail('задача завершена. Чтобы вернуться к ней: stage <задача> <этап> now');
    x.t.turn = { who: args[1], text: o.text, say: o.say || null };
    save(x, `Теперь ${WHO[args[1]]}: ${o.text}`);
  },
  route() {
    const x = open(); need('stages');
    const was = x.t.route, old = Object.fromEntries(was.stages.map((s) => [s.id, s.status]));
    const st = o.stages.split(/,(?=\s*[a-z0-9-]+\s*:)/).map((s) => { const [id, ...n] = s.split(':'); return { id: id.trim(), name: n.join(':').trim() }; });
    if (st.some((s) => !ID.test(s.id) || !s.name)) fail('этапы пишутся так: "brief:Бриф, handoff:Передача". id латиницей');
    if (new Set(st.map((s) => s.id)).size !== st.length) fail('этапы повторяются');
    if (st.length < 2 || st.at(-1).id !== 'handoff') fail('в маршруте нужен хотя бы один рабочий этап, последним идёт handoff');
    const renamed = was.approved && st.map((s) => s.id).join() === was.stages.map((s) => s.id).join(); // те же этапы, другие имена: согласие в силе
    x.t.route = { approved: renamed, stages: st.map((s) => ({ ...s, status: old[s.id] || 'next' })) };
    if (renamed) return save(x, 'Этапы переименованы, согласие в силе.');
    save(x, `Маршрут предложен: ${st.map((s) => s.name).join(' → ')}. Покажите дизайнеру и дождитесь согласия, затем approve.`);
  },
  approve() {
    const x = open(), st = x.t.route.stages;
    if (!st.length) fail('маршрут ещё не предложен');
    const e = briefErrors(x.dir); if (e.length) fail(`сначала бриф:\n  ${e.join('\n  ')}`);
    x.t.route.approved = true;
    // Бриф к этому моменту написан и согласован вместе с маршрутом.
    if (st[0].id === 'brief') st[0].status = 'done';
    const next = st.find((s) => s.status !== 'done');
    save(x, `Маршрут подтверждён.${next ? ` Дальше: ${next.id}` : ''}`);
  },
  stage() {
    const x = open(), st = x.t.route.stages, i = st.findIndex((s) => s.id === args[1]);
    if (i < 0) fail(`нет этапа ${args[1]}. Есть: ${st.map((s) => s.id).join(', ')}`);
    if (!x.t.route.approved) fail('маршрут не подтверждён дизайнером');
    if (args[2] === 'now') {
      const skipped = st.slice(0, i).filter((s) => s.status !== 'done');
      if (skipped.length) fail(`не закончены: ${skipped.map((s) => s.name).join(', ')}. Лишний этап уберите из маршрута`);
      st.forEach((s, k) => { if (k > i) s.status = 'next'; }); st[i].status = 'now';
    } else if (args[2] === 'done') {
      if (st[i].status !== 'now') fail('закончить можно только текущий этап');
      const e = st[i].id === 'brief' ? briefErrors(x.dir) : resultErrors(x.dir, st[i].id);
      if (e.length) fail(`этап не готов:\n  ${e.join('\n  ')}`);
      st[i].status = 'done';
    } else fail('статус: now или done');
    if (x.t.closedAt) { x.t.closedAt = null; x.t.turn = { who: 'agent', text: st[i].name, say: null }; }
    save(x, `${st[i].name}: ${args[2] === 'now' ? 'начат' : 'готов'}${args[2] === 'done' && st[i + 1] ? `. Следующий: ${st[i + 1].id}` : ''}`);
  },
  source() {
    const x = open(); need('title');
    if ([o.file, o.link, o.waiting].filter(Boolean).length === 0) fail('нужно одно из: --file, --link, --waiting');
    if (o.file && !isFile(x.dir, o.file)) fail(`нет файла ${o.file} в папке задачи`);
    const s = { title: o.title, status: o.file ? 'saved' : o.link ? 'link' : 'waiting', file: o.file || null, link: o.link || null, note: o.note || null };
    const i = x.t.sources.findIndex((v) => v.title === o.title);
    if (i < 0) x.t.sources.push(s); else x.t.sources[i] = s;
    save(x, `Материал записан: ${o.title}`);
  },
  ask() { const x = open(); need('to', 'text'); const id = `q${Math.max(0, ...x.t.questions.map((q) => +q.id.slice(1))) + 1}`; x.t.questions.push({ id, to: o.to, text: o.text, answer: null }); save(x, `Вопрос ${id} записан.`); },
  answer() { const x = open(); need('text'); const q = x.t.questions.find((v) => v.id === args[1]) || fail(`нет вопроса ${args[1]}`); q.answer = o.text; save(x, `Ответ на ${q.id} записан.`); },
  decide() { const x = open(); need('text'); x.t.decisions.push({ date: today(), text: o.text, why: o.why || null }); save(x, 'Решение записано.'); },
  remove() {
    const x = open(), key = { decision: 'decisions', question: 'questions', source: 'sources' }[args[1]] || fail('что убрать: decision | question | source');
    const list = x.t[key], i = key === 'decisions' ? Number(args[2]) - 1 : list.findIndex((v) => (v.id || v.title) === args[2]);
    if (!list[i]) fail(`не найдено: ${args[2]}`);
    list.splice(i, 1); save(x, 'Запись убрана.');
  },
  check() { const { dir, t } = open(), e = check(dir, t); if (e.length) fail(`${e.length} шт.\n  ${e.join('\n  ')}`); console.log('Всё в порядке.'); },
  close() {
    const x = open(), left = x.t.route.stages.filter((s) => s.status !== 'done');
    if (!x.t.route.stages.length) fail('маршрута нет');
    const result = (id) => { const p = path.join(x.dir, 'stages', id, 'result.json'); return fs.existsSync(p) ? read(p) : { blocks: [] }; };
    const tails = [...x.t.questions.filter((q) => q.answer === null).map((q) => `вопрос без ответа: ${q.text}`), ...x.t.sources.filter((s) => s.status === 'waiting').map((s) => `не дождались: ${s.title}`),
      ...result('handoff').blocks.filter((b) => b.type === 'files').flatMap((b) => b.items.filter((f) => !f.ok).map((f) => `файл не проверен: ${f.title}`)),
      ...result('feedback').blocks.filter((b) => b.type === 'feedback').flatMap((b) => b.items.filter((p) => p.verdict !== 'no' && p.done !== true).map((p) => `${{ do: 'правка не подтверждена', ask: 'не уточнили' }[p.verdict] || 'правка без решения'}: ${p.quote}`)),
      ...result('review').blocks.filter((b) => b.type === 'findings').flatMap((b) => b.items.filter((f) => f.fixed !== true && (f.answer === 'later' || f.answer === 'fix')).map((f) => `${f.answer === 'later' ? 'отложено' : 'не подтверждено исправление'}: ${f.title}`))];
    // Всё сразу: чтобы дизайнер услышал о хвостах один раз, а не по очереди.
    if (left.length) fail(`не закончены этапы: ${left.map((s) => s.name).join(', ')}${tails.length ? `\nЕщё останутся хвосты:\n  ${tails.join('\n  ')}` : ''}`);
    if (tails.length && !o.anyway) fail(`остались хвосты:\n  ${tails.join('\n  ')}\nРасскажите о них дизайнеру. Согласен закрыть так: close --anyway`);
    x.t.closedAt = new Date().toISOString(); x.t.turn = null; save(x, 'Задача завершена.');
  },
};
if (!cmd || o.help) console.log(HELP);
else if (Object.hasOwn(COMMANDS, cmd)) COMMANDS[cmd]();
else fail(`нет команды ${cmd}\n\n${HELP}`);
