// Раскладывает результаты этапов по смыслу: макеты с версиями, круги правок, списки, готовые файлы.
// Блок — это запись из result.json, его имя — type. Новый блок: добавьте сюда функцию с таким именем.
const own = (i) => i.from === 'designer' || i.from === 'agent';
const WHEN = /[\s,.:()—–-]*\(?(было|стало|до|после)\)?$/i;

export const BLOCKS = {
  gallery: (b, d) => b.items.forEach((i) => (own(i) ? d.shot(i) : d.refs.push(i))),
  compare(b, d, stage) { // «Корзина, было» и «Корзина, стало» — версии одного макета
    const last = b.items.at(-1), name = b.items.map((i) => String(i.label ?? '').replace(WHEN, '').trim()).find(Boolean) || stage.name;
    b.items.forEach((i) => d.shot({ ...i, label: name, tag: i.label, order: last.date }));
  },
  findings: (b, d) => (b.image ? d.shot(b.image, b.items) : d.notes.push(...b.items)),
  feedback: (b, d) => d.rounds.push(b),
  list: (b, d, stage) => d.lists.push({ title: b.title || stage.name, items: b.items }),
  files: (b, d) => d.files.push(...b.items),
};

export function dossier(t) {
  const d = { shots: [], notes: [], rounds: [], lists: [], files: [], refs: [], troubles: [] };
  /* Один макет узнаём по содержимому файла, а если он изменился — по названию. */
  d.shot = (i, notes = []) => {
    const same = (v) => i.hash && v.hash === i.hash;
    let s = d.shots.find((x) => x.versions.some(same)) || d.shots.find((x) => x.name === i.label);
    if (!s) d.shots.push(s = { name: i.label, versions: [] });
    let v = s.versions.find(same); if (!v) s.versions.push(v = { ...i, order: i.order || i.date || '', notes: [] });
    v.tag ||= i.tag; v.notes.push(...notes);
  };
  for (const s of t.stages) {
    if (s.error) d.troubles.push(`${s.name}: файл результата не читается. ${s.error}`);
    for (const b of s.blocks || []) {
      if (Object.hasOwn(BLOCKS, b.type ?? '')) { try { if (!Array.isArray(b.items)) throw new Error(); BLOCKS[b.type](b, d, s); } catch { d.troubles.push(`${s.name}: блок «${b.type}» не получилось показать`); } } else d.troubles.push(`${s.name}: незнакомый блок «${b.type}». Обновите скилл design-ui`);
    }
  }
  d.shots.forEach((s) => s.versions.sort((a, b) => a.order.localeCompare(b.order)));
  return d;
}
