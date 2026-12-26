// Раскладывает задачу по этапам: что показать на каждом. Макеты общие для всей задачи: у них видны версии из разных этапов.
// Блок — это запись из result.json, его имя — type. Новый блок: функция с таким именем здесь и вид для него в views/.
const own = (i) => i.from === 'designer' || i.from === 'agent';
const WHEN = /[\s,.:()—–-]*\(?(было|стало|до|после)\)?$/i;

export const BLOCKS = {
  gallery: (b, v, shot) => b.items.forEach((i) => { const s = shot(i); if (!v.shots.includes(s)) v.shots.push(s); }),
  compare(b, v, shot) { // «Корзина, было» и «Корзина, стало» — версии одного макета
    const last = b.items.at(-1), name = b.items.map((i) => String(i.label ?? '').replace(WHEN, '').trim()).find(Boolean) || v.name;
    b.items.forEach((i) => shot({ ...i, label: name, tag: i.label, order: last.date })); v.pairs.push(b.items);
  },
  findings(b, v, shot) { if (b.image) shot(b.image, b.items); v.checks.push(b); },
  feedback: (b, v) => v.rounds.push(b),
  list: (b, v) => v.lists.push({ title: b.title || v.name, items: b.items }),
  files: (b, v) => v.files.push(...b.items),
  directions: (b, v) => v.ideas.push(...b.items), // только в старых задачах
  matrix: (b, v) => v.tables.push({ cols: Array.isArray(b.cols) ? b.cols : [], items: b.items }),
};

/* Обычный порядок этапов: по нему ставим на место те, которых в маршруте уже нет. */
const ORDER = { brief: 'Бриф', research: 'Исследование', directions: 'Направления', scenarios: 'Сценарии', sketches: 'Эскизы', layout: 'Макет', edit: 'Правка', review: 'Проверка', approval: 'Согласование', feedback: 'Правки', adapt: 'Форматы', spec: 'Описание для разработки', handoff: 'Передача' };
const rank = (id) => Object.keys(ORDER).indexOf(id);
function lineup(t) {
  const out = t.stages.filter((s) => s.status);
  if (!out.some((s) => s.id === 'brief')) out.unshift({ id: 'brief', name: ORDER.brief, status: !out.length ? 'now' : t.brief.length ? 'done' : null });
  for (const s of t.stages.filter((x) => !x.status && x.id !== 'brief' && (x.blocks?.length || x.error))) {
    const at = rank(s.id) < 0 ? -1 : out.findIndex((x) => rank(x.id) > rank(s.id));
    out.splice(at < 0 ? out.length : at, 0, { ...s, name: ORDER[s.id] || s.name });
  }
  return out;
}

export function dossier(t) {
  const shots = [];
  /* Один макет узнаём по содержимому файла, а если он изменился — по названию. */
  const shot = (i, notes = []) => {
    const same = (v) => i.hash && v.hash === i.hash;
    let s = shots.find((x) => x.versions.some(same)) || shots.find((x) => x.name === i.label);
    if (!s) shots.push(s = { name: i.label, versions: [] });
    let v = s.versions.find(same); if (!v) s.versions.push(v = { ...i, order: i.order || i.date || '', notes: [] });
    v.tag ||= i.tag; v.notes.push(...notes); return s;
  };
  const stages = lineup(t).map((s) => {
    const v = { id: s.id, name: s.name, status: s.status, shots: [], pairs: [], checks: [], rounds: [], lists: [], files: [], ideas: [], tables: [], troubles: s.error ? [`Файл результата не читается. ${s.error}`] : [] };
    for (const b of s.blocks || []) {
      if (!Object.hasOwn(BLOCKS, b.type ?? '')) { v.troubles.push(`Незнакомый блок «${b.type}». Обновите скилл design-ui`); continue; }
      try { if (!Array.isArray(b.items)) throw new Error(); BLOCKS[b.type](b, v, shot); } catch { v.troubles.push(`Блок «${b.type}» не получилось показать`); }
    }
    v.filled = s.id === 'brief' ? Boolean(t.brief.length || t.request?.lines.length) : Boolean(s.blocks?.length || s.error);
    v.open = v.filled || s.id === 'brief' || s.status !== 'next'; // этап ещё не начат — открывать нечего
    return v;
  });
  shots.forEach((s) => s.versions.sort((a, b) => a.order.localeCompare(b.order)));
  return { stages, shots, cover: shots.map((s) => s.versions.at(-1)).filter((v) => v.url && own(v)).at(-1) };
}

/** Какой этап показать: названный в адресе, иначе текущий, а если в нём ещё пусто — последний, где что-то есть. */
export function pick(d, id) {
  const open = d.stages.filter((s) => s.open), now = open.find((s) => s.status === 'now');
  return open.find((s) => s.id === id) || (now?.filled ? now : null) || open.filter((s) => s.filled).at(-1) || now || open[0];
}
