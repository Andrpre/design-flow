import { esc, isWeb } from '../core/html.mjs';
import { part } from '../core/paint.mjs';
import { link, requirement, row, rows } from '../parts.mjs';

const EMPTY = { goal: '', idea: [], reqs: [], yes: [], no: [], limits: [] };
const section = (cls, title, html) => part(cls, 'section', `<h2>${title}</h2>${html}`);
const plain = (items) => `<ul>${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

function material(s) {
  const title = s.url ? link(s.url, s.title) : isWeb(s.link) ? link(s.link, s.title) : esc(s.title);
  return row(title, esc(s.note || (s.file && !s.url ? 'Файл пропал из папки' : '')));
}

export default {
  id: 'context', name: 'Контекст',
  render(t) {
    const b = t.brief || EMPTY;
    const materials = t.sources.filter((s) => s.status !== 'waiting'), answered = t.questions.filter((q) => q.answer != null);
    const waiting = [...t.questions.filter((q) => q.answer == null).map((q) => [q.to, q.text]), ...t.sources.filter((s) => s.status === 'waiting').map((s) => [s.title, s.note || 'ещё не прислали'])];
    return { cls: 'context', parts: [
      part('goal', 'section', `<h2>${esc(b.goal || 'Цель ещё не записана')}</h2>`),
      section('reqs', 'Требования', b.reqs.length ? `<ol>${b.reqs.map((r) => `<li data-n="${esc(r.id)}"><span>${requirement(r)}</span></li>`).join('')}</ol>` : '<p>Появятся вместе с брифом.</p>'),
      b.idea.length && section('', 'Замысел', rows(b.idea.map((x) => row(esc(x), '')).join(''))),
      section('', 'Материалы', rows(materials.map(material).join('') || row('Пока пусто', ''))),
      b.yes.length + b.no.length && part('taste', 'section', `<div><h2>Так</h2>${plain(b.yes)}</div><div><h2>Не так</h2>${plain(b.no)}</div>`),
      waiting.length && section('asks', 'Ждём', waiting.map(([who, what]) => `<p><b>${esc(who)}</b> ${esc(what)}</p>`).join('')),
      b.limits.length && section('', 'Границы', rows(b.limits.map((x) => row(esc(x), '')).join(''))),
      answered.length && section('', 'Ответили', rows(answered.map((q) => row(`${esc(q.to)}: ${esc(q.text)}`, esc(q.answer))).join(''))),
    ].filter(Boolean) };
  },
};
