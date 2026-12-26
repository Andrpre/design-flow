// Задача: этапы — это переходы, на экране один этап. Решения видны на каждом.
import { pick } from '../core/dossier.mjs';
import { date, esc } from '../core/html.mjs';
import { opened, to } from '../core/links.mjs';
import { box, empty, icon, trouble } from '../parts.mjs';
import { VIEWS } from '../views/index.mjs';
import { head, nameOf } from './head.mjs';

function route(t, d, on) {
  const one = (s) => {
    const now = s.status === 'now', html = `${s.status === 'done' ? icon('check') : now ? '<i></i>' : ''}${esc(s.name)}${s.status === 'done' ? '<span class="sr">, готово</span>' : now ? '<small>сейчас</small>' : ''}`;
    return `<li>${s.open ? `<a href="${to.stage(t, s)}"${s === on ? ' aria-current="page"' : ''}>${html}</a>` : `<span>${html}</span>`}</li>`;
  };
  return `<nav class="route" aria-label="Этапы"><ol>${d.stages.map(one).join('')}</ol></nav>`;
}
const decision = (x) => `<li class="fact"><span>${esc(x.text)}</span>${x.why ? `<small>${esc(x.why)}</small>` : ''}<time>${esc(date(x.date))}</time></li>`;

export default {
  render({ t, d, brand, stage, args = [] }) {
    const s = pick(d, stage), seen = VIEWS.map((view) => view({ t, d, s, open: opened(args) })).filter(Boolean), html = seen.map((x) => x.main || '').join('');
    const side = t.archivedAt ? `<p class="status">В архиве с ${esc(date(t.archivedAt))}</p>` : '';
    return {
      title: `${nameOf(t)}: ${s.name}`, head: head({ brand, crumbs: t.kind ? [`<span>${esc(t.kind)}</span>`] : [], title: nameOf(t), side }) + route(t, d, s),
      main: s.troubles.map(trouble).join('') + (html || (s.troubles.length ? '' : empty('Пока пусто', s.id === 'brief' ? 'Бриф появится здесь сам.' : 'Результат этапа появится здесь сам.'))),
      aside: seen.map((x) => x.aside || '').join('') + box('Решения', [...t.decisions].reverse().map(decision).join('')),
      images: seen.flatMap((x) => x.images || []),
    };
  },
};
