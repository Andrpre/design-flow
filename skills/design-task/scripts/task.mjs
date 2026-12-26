#!/usr/bin/env node
// Состояние задач design-flow. Единственный, кто пишет task.json. Формат: ../references/format.md.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

const HELP = `Использование: node task.mjs <команда> [задача] [параметры]

  init <папка>                                   создать рабочую папку
  list [--brand ID] [--archive]                  задачи и чей ход; --archive показывает архив
  new --title T --kind K [--id ID] [--brand ID]  создать задачу
  show <задача>                                  состояние задачи
  turn <задача> designer|agent|others --text T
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
  archive <задача> [--anyway --why W]            убрать в архив; незавершённую — только с --anyway и причиной
  restore <задача>                               вернуть из архива туда, где остановились

Память бренда, общая для его задач (brands/<бренд>/brand.md):
  brand list | show <бренд>                      все бренды | файл одного
  brand new --title T [--id ID]                  завести бренд
  brand set <задача> <бренд>|none                чья это задача
  learn <бренд> --text T [--why W] [--special]   запомнить правило, с --special — особенность
        [--task ЗАДАЧА [--decision N]]           откуда узнали; с --decision текст берётся из решения
        [--instead B3]                           новое вместо прежнего
  forget <бренд> B3 [--why W]                    правило больше не действует

Рабочая папка ищется от текущей вверх. Можно указать: --root <папка>.`;

const WHO = { designer: 'ход дизайнера', agent: 'работает агент', others: 'ждём других' };
const fail = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
const { values: o, positionals } = (() => {
  const opt = Object.fromEntries(['title', 'kind', 'id', 'text', 'stages', 'file', 'link', 'note', 'to', 'why', 'root', 'brand', 'task', 'decision', 'instead'].map((k) => [k, { type: 'string' }]));
  try { return parseArgs({ allowPositionals: true, options: { ...opt, waiting: { type: 'boolean' }, anyway: { type: 'boolean' }, archive: { type: 'boolean' }, special: { type: 'boolean' }, help: { type: 'boolean' } } }); } catch (e) { return fail(e.message); }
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
/** archived: команда годится и для задачи в архиве. Остальные её не меняют. */
const open = ({ id = args[0], archived = false } = {}) => {
  if (!id) fail('укажите задачу');
  if (!ID.test(id)) fail(`неверное имя задачи: ${id}`);
  const dir = path.join(findRoot(), 'tasks', id), file = path.join(dir, 'task.json');
  if (!fs.existsSync(file)) fail(`нет задачи ${id}. Список: task.mjs list`);
  const t = read(file);
  if (t.archivedAt && !archived) fail(`задача ${id} в архиве. Вернуть: restore ${id}`);
  return { dir, file, t };
};
const save = ({ file, t }, msg) => { t.updatedAt = new Date().toISOString(); write(file, t); console.log(msg); };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const inside = (dir, f) => { const r = path.relative(dir, path.resolve(dir, f)); return r && !r.startsWith('..') && !path.isAbsolute(r); };
const isFile = (dir, f) => typeof f === 'string' && inside(dir, f) && fs.existsSync(path.resolve(dir, f)) && fs.statSync(path.resolve(dir, f)).isFile();

const RU = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slug = (s) => [...s.toLowerCase()].map((c) => RU[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48).replace(/-$/, '');

/* Память бренда. Номера ведёт скрипт, остальные разделы файла пишет агент. */
const RULE = /^- (B\d+): \S/, KINDS = { rule: 'Правила', note: 'Особенности' }, GONE = 'Больше не действует';
const brandFile = (root, id) => path.join(root, 'brands', id, 'brand.md');
const brandIds = (root) => { const d = path.join(root, 'brands'); return fs.existsSync(d) ? fs.readdirSync(d).filter((n) => ID.test(n) && fs.existsSync(brandFile(root, n))).sort() : []; };
function openBrand(id) {
  const root = findRoot(), all = brandIds(root);
  if (!all.includes(id)) fail(`нет бренда ${id ?? ''}. ${all.length ? `Есть: ${all.join(', ')}` : 'Завести: brand new --title …'}`);
  const file = brandFile(root, id), lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  return { root, id, file, lines, name: (lines.find((l) => /^# \S/.test(l)) || `# ${id}`).slice(2).trim() };
}
function section(lines, name) { // где раздел: [строка заголовка, строка после последней записи]
  const from = lines.findIndex((l) => l.trim() === `## ${name}`); if (from < 0) return null;
  let to = lines.findIndex((l, i) => i > from && /^##? /.test(l)); if (to < 0) to = lines.length;
  while (to > from + 1 && !lines[to - 1].trim()) to--;
  return [from, to];
}
function put(b, name, line) {
  let at = section(b.lines, name);
  if (!at) { while (b.lines.length && !b.lines.at(-1).trim()) b.lines.pop(); b.lines.push('', `## ${name}`); at = [0, b.lines.length]; }
  b.lines.splice(at[1], 0, line);
}
const retire = (b, id, why) => {
  const gone = section(b.lines, GONE), i = b.lines.findIndex((l, k) => l.startsWith(`- ${id}: `) && !(gone && k > gone[0] && k < gone[1]));
  if (i < 0) fail(`у бренда нет действующего ${id}`);
  const [line] = b.lines.splice(i, 1); put(b, GONE, `${line}. ${why}`);
};
const saveBrand = (b) => { const tmp = `${b.file}.${process.pid}.tmp`; fs.writeFileSync(tmp, `${b.lines.join('\n').trimEnd()}\n`); fs.renameSync(tmp, b.file); };
const oneLine = (s) => s.replace(/\s+/g, ' ').trim().replace(/\.$/, '');
function brandErrors(root, id) {
  if (!id) return [];
  if (!brandIds(root).includes(id)) return [`нет бренда ${id}: brands/${id}/brand.md`];
  const lines = fs.readFileSync(brandFile(root, id), 'utf8').split(/\r?\n/), ids = lines.map((l) => RULE.exec(l)?.[1]).filter(Boolean), e = [];
  if (new Set(ids).size !== ids.length) e.push(`brands/${id}/brand.md: номера правил повторяются`);
  const at = section(lines, KINDS.rule);
  if (at && lines.slice(at[0] + 1, at[1]).some((l) => l.startsWith('- ') && !RULE.test(l))) e.push(`brands/${id}/brand.md: правила пишутся строками «- B1: текст», добавляет их learn`);
  return e;
}
const BRAND = (name) => `# ${name}\n\n## О компании\n\n## Дизайн-система\n\n## Вкус\n\n## Тексты\n\n## Как работаем\n\n## ${KINDS.rule}\n\n## ${KINDS.note}\n`;
// Раньше правила лежали одним файлом на все задачи.
const oldRules = (root) => { const f = path.join(root, 'brand', 'rules.md'); return fs.existsSync(f) && /^\s*[-*\d]/m.test(fs.readFileSync(f, 'utf8')); };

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
  gallery: { image: true }, compare: { image: true },
  findings: { need: { title: str, text: str, weight: oneOf('major', 'minor') }, may: { answer: oneOf('fix', 'keep', 'later'), axis: oneOf('brief', 'rules', 'access', 'craft', 'ux', 'file'), basis: oneOf('measured', 'seen', 'brief'), fixed: oneOf(true, false), x: pct, y: pct } },
  feedback: { need: { quote: str, means: str }, may: { verdict: oneOf('do', 'ask', 'no'), advice: oneOf('do', 'ask', 'no'), kind: oneOf('error', 'change', 'new', 'question', 'errand'), done: oneOf(true, false) } },
  files: { need: { file: str, title: str, ok: (v) => typeof v === 'boolean' } },
  // Только читаем: были в задачах, начатых до версии без этапа направлений.
  directions: { need: { name: str, idea: str } }, matrix: { need: { title: str } },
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
  e.push(...brandErrors(path.resolve(dir, '../..'), t.brand));
  for (const s of st) if (s.id !== 'brief' && (s.status === 'done' || fs.existsSync(path.join(dir, 'stages', s.id, 'result.json')))) e.push(...resultErrors(dir, s.id));
  return e;
}

const status = (t) => `${t.archivedAt ? 'В архиве. ' : ''}${t.closedAt ? 'Завершена' : `${WHO[t.turn.who]}: ${t.turn.text}`}`;

const COMMANDS = {
  init() {
    const dir = path.resolve(args[0] || fail('укажите папку'));
    if (fs.existsSync(path.join(dir, 'design-flow.json'))) return console.log(`Рабочая папка уже есть: ${dir}`);
    for (const d of ['brands', 'tasks']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    const put = (f, s) => { if (!fs.existsSync(path.join(dir, f))) fs.writeFileSync(path.join(dir, f), s); };
    put('config.md', '# Настройки\n\nЕщё не заполнены. Заполнит /design-setup.\n');
    put('tools.md', '# Инструменты\n\nЕщё не настроены: заполнит /design-setup. Всё можно сделать вручную.\n');
    write(path.join(dir, 'design-flow.json'), { format: 1 });
    console.log(`Рабочая папка создана: ${dir}`);
  },
  list() {
    const root = findRoot(), dir = path.join(root, 'tasks');
    const every = fs.readdirSync(dir).filter((d) => fs.existsSync(path.join(dir, d, 'task.json'))).map((d) => read(path.join(dir, d, 'task.json'))).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (o.brand && !brandIds(root).includes(o.brand)) fail(`нет бренда ${o.brand}`);
    const mine = every.filter((t) => !o.brand || t.brand === o.brand), all = mine.filter((t) => !!t.archivedAt === !!o.archive), hidden = mine.length - all.length;
    console.log(`Рабочая папка: ${root}`);
    if (!all.length) console.log(o.archive ? 'Архив пуст.' : 'Задач пока нет.');
    for (const t of all) console.log(`${t.id}: ${t.title}${t.brand ? ` [${t.brand}]` : ''}. ${status(t)}`);
    if (!o.archive && hidden) console.log(`В архиве: ${hidden}. Показать: list --archive`);
    if (oldRules(root)) console.log('Старые общие правила лежат в brand/rules.md. Перенесите их в память бренда.');
  },
  new() {
    need('title', 'kind');
    const brands = brandIds(findRoot()); if (o.brand) openBrand(o.brand);
    const id = o.id || slug(o.title);
    if (!ID.test(id)) fail('не вышло составить имя папки, задайте --id латиницей');
    const dir = path.join(findRoot(), 'tasks', id);
    if (fs.existsSync(dir)) fail(`папка ${id} уже есть. Задайте другой --id`);
    for (const d of ['context', 'stages', 'export']) fs.mkdirSync(path.join(dir, d), { recursive: true });
    const now = new Date().toISOString();
    write(path.join(dir, 'task.json'), { format: 1, id, title: o.title, kind: o.kind, brand: o.brand || null, turn: { who: 'agent', text: 'Собирает контекст' }, route: { approved: false, stages: [] }, sources: [], questions: [], decisions: [], createdAt: now, updatedAt: now, closedAt: null, archivedAt: null });
    console.log(`Задача создана: ${id}\n${dir}`);
    if (o.brand) console.log(`Прочитайте память бренда: ${brandFile(findRoot(), o.brand)}`);
    else if (brands.length) console.log(`Бренд не указан. Есть: ${brands.join(', ')}. Указать: brand set ${id} <бренд>`);
  },
  show() {
    const { dir, t } = open({ archived: true }), mark = { done: '[x]', now: '[>]', next: '[ ]' };
    console.log([`${t.title} (${t.kind})`, dir, status(t), t.brand ? `Бренд: ${t.brand}, ${brandFile(findRoot(), t.brand)}` : 'Бренд: не указан',
      '', `Маршрут${t.route.stages.length ? (t.route.approved ? '' : ' (не подтверждён)') : ': ещё не предложен'}`, ...t.route.stages.map((s) => `  ${mark[s.status]} ${s.id}: ${s.name}`),
      '', 'Материалы', ...t.sources.map((s) => `  ${s.title}: ${s.file || s.link || 'ждём'}${s.note ? `. ${s.note}` : ''}`),
      '', 'Открытые вопросы', ...t.questions.filter((q) => q.answer === null).map((q) => `  ${q.id}. ${q.to}: ${q.text}`),
      '', 'Решения', ...t.decisions.map((d, i) => `  ${i + 1}. ${d.date}. ${d.text}${d.why ? `. Почему: ${d.why}` : ''}${d.rule ? `. В памяти бренда: ${d.rule}` : ''}`)].join('\n'));
  },
  turn() {
    const x = open(); need('text');
    if (!WHO[args[1]]) fail(`чей ход: ${Object.keys(WHO).join(' | ')}`);
    if (x.t.closedAt) fail('задача завершена. Чтобы вернуться к ней: stage <задача> <этап> now');
    x.t.turn = { who: args[1], text: o.text };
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
    if (x.t.closedAt) { x.t.closedAt = null; x.t.turn = { who: 'agent', text: st[i].name }; }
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
  check() { const { dir, t } = open({ archived: true }), e = check(dir, t); if (e.length) fail(`${e.length} шт.\n  ${e.join('\n  ')}`); console.log('Всё в порядке.'); },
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
    const fresh = x.t.decisions.map((d, i) => `  ${i + 1}. ${d.text}`).filter((_, i) => !x.t.decisions[i].rule);
    if (x.t.brand && fresh.length) console.log(`Решения, которых нет в памяти бренда ${x.t.brand}:\n${fresh.join('\n')}`);
  },
  archive() {
    const x = open();
    if (!x.t.closedAt) {
      if (!o.anyway) fail('задача не завершена. Закончите её (close) или, если дизайнер от неё отказался или отложил: archive --anyway --why …');
      need('why'); x.t.decisions.push({ date: today(), text: 'Убрали в архив незаконченной', why: o.why });
    }
    x.t.archivedAt = new Date().toISOString(); save(x, `В архиве: ${x.t.title}. Файлы на месте. Вернуть: restore ${x.t.id}`);
  },
  restore() {
    const x = open({ archived: true }); if (!x.t.archivedAt) fail('задача и так не в архиве');
    x.t.archivedAt = null; save(x, `Вернули: ${x.t.title}. ${status(x.t)}${x.t.closedAt ? '. Продолжить работу: stage <задача> <этап> now' : ''}`);
  },
  brand() {
    const root = findRoot(), [what, a, b] = args;
    if (what === 'list' || !what) {
      const tasks = fs.readdirSync(path.join(root, 'tasks')).map((d) => path.join(root, 'tasks', d, 'task.json')).filter((f) => fs.existsSync(f)).map(read), all = brandIds(root);
      console.log(all.length ? all.map((id) => { const x = openBrand(id); return `${id}: ${x.name}. Задач: ${tasks.filter((t) => t.brand === id).length}. ${x.file}`; }).join('\n') : 'Брендов пока нет.');
    } else if (what === 'show') { const x = openBrand(a); console.log(`${x.file}\n\n${x.lines.join('\n')}`); }
    else if (what === 'new') {
      need('title'); const id = o.id || slug(o.title), f = brandFile(root, id);
      if (!ID.test(id) || id === 'none') fail('не вышло составить имя папки, задайте --id латиницей');
      if (fs.existsSync(f)) fail(`бренд ${id} уже есть`);
      fs.mkdirSync(path.join(path.dirname(f), 'files'), { recursive: true }); fs.writeFileSync(f, BRAND(oneLine(o.title)));
      console.log(`Бренд заведён: ${id}\n${f}`);
    } else if (what === 'set') {
      const x = open({ id: a }); if (b !== 'none') openBrand(b);
      if (x.t.brand && x.t.brand !== b) for (const d of x.t.decisions) delete d.rule; // номера были из памяти другого бренда
      x.t.brand = b === 'none' ? null : b; save(x, b === 'none' ? 'Задача без бренда.' : `Бренд задачи: ${b}. Прочитайте: ${brandFile(root, b)}`);
    } else fail('brand list | show | new | set');
  },
  learn() {
    const b = openBrand(args[0]), x = o.task ? open({ id: o.task, archived: true }) : null;
    if (x && x.t.brand !== b.id) fail(`задача ${o.task} не этого бренда: ${x.t.brand || 'бренд не указан'}`);
    if (o.decision && !x) fail('--decision нужен вместе с --task');
    const d = o.decision ? x.t.decisions[Number(o.decision) - 1] || fail(`нет решения ${o.decision}`) : null;
    if (d?.rule) fail(`решение уже в памяти бренда: ${d.rule}`);
    if (!d) need('text');
    const text = oneLine(o.text || d.text), why = oneLine(o.why || d?.why || '');
    if (!text) fail('пустой текст');
    const said = (l) => l.replace(/^- B\d+: /, '').split(/\. Почему: | \(\d{4}-/)[0].toLowerCase(), gone = section(b.lines, GONE);
    const twin = b.lines.find((l, k) => RULE.test(l) && said(l) === text.toLowerCase() && !(gone && k > gone[0] && k < gone[1]));
    if (twin) fail(`уже записано: ${RULE.exec(twin)[1]}`);
    const id = `B${Math.max(0, ...b.lines.map((l) => +(/^- B(\d+): /.exec(l)?.[1] || 0))) + 1}`;
    if (o.instead) retire(b, o.instead, `Вместо него ${id}, ${today()}`);
    put(b, o.special ? KINDS.note : KINDS.rule, `- ${id}: ${text}${why ? `. Почему: ${why}` : ''} (${today()}${x ? `, ${x.t.id}` : ''})`);
    saveBrand(b);
    if (d) { d.rule = id; write(x.file, x.t); }
    console.log(`Запомнили для ${b.name}: ${id}. ${text}`);
  },
  forget() {
    const b = openBrand(args[0]); if (!/^B\d+$/.test(args[1] || '')) fail('какое правило: B3');
    retire(b, args[1], `Отменили ${today()}${o.why ? `: ${oneLine(o.why)}` : ''}`); saveBrand(b); console.log(`${args[1]} больше не действует.`);
  },
};
if (!cmd || o.help) console.log(HELP);
else if (Object.hasOwn(COMMANDS, cmd)) COMMANDS[cmd]();
else fail(`нет команды ${cmd}\n\n${HELP}`);
