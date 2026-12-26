// Бренд: что о нём помнит агент, его задачи и файлы.
import { date, esc } from '../core/html.mjs';
import { dossier } from '../core/dossier.mjs';
import { to } from '../core/links.mjs';
import { box, empty, iconOf, item, mono, prose, row } from '../parts.mjs';
import { nameOf, place } from './head.mjs';

/** «B3: Цены без копеек. Почему: так на кассах (2026-12-24, zadacha)» → правило и причина. */
function rule(s) {
  const m = /^B\d+: (.*?)(?:\. Почему: (.*?))?(?: \(\d{4}-\d\d-\d\d[^)]*\)(.*))?$/.exec(s); if (!m) return prose(s);
  const more = [m[2], m[3]?.replace(/^\. /, '').replace(/ B\d+, (\d{4}-\d\d-\d\d)/, (_, d) => ` новое правило с ${date(d)}`)].filter(Boolean).join('. ');
  return `${prose(m[1])}${more ? `<small>${prose(more)}</small>` : ''}`;
}
const cover = (t) => (t.error ? null : dossier(t).shots.map((s) => s.versions.at(-1)).filter((v) => v.url).at(-1));

export default {
  render({ brand: b, data }) {
    const tasks = data.tasks.filter((t) => t.brand === b.id).sort((x, y) => Boolean(x.archivedAt) - Boolean(y.archivedAt));
    const card = (t) => { const c = cover(t); return `<li><a class="card" href="${to.task(t)}"><span class="cover">${c ? `<img src="${esc(c.url)}" alt="">` : ''}</span><span>${esc(nameOf(t))}<small>${esc(t.archivedAt ? `В архиве с ${date(t.archivedAt)}` : place(t))}</small></span></a></li>`; };
    return {
      title: b.name, head: `<div class="title brand">${mono(b, 'big')}<h1>${esc(b.name)}</h1></div>`,
      main: b.sections.length ? `<div class="doc">${b.sections.map((s) => row(s.title, s.items.map(rule))).join('')}</div>` : b.missing ? empty('Файл бренда не нашёлся', `Нет brands/${b.id}/brand.md`) : empty('Пока пусто', 'Правила и особенности бренда появятся здесь по ходу работы.'),
      aside: box('Задачи', tasks.map(card).join('')) + box('Файлы', b.files.map((f) => item({ name: iconOf(f.title), title: f.title, href: f.url })).join('')),
    };
  },
};
