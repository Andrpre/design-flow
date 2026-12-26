// Направления на выбор и сверка с брифом. Такой этап есть только в старых задачах.
import { esc } from '../core/html.mjs';
import { picture } from '../parts.mjs';

const VERDICT = { chosen: 'Выбрано', partly: 'Взяли часть', rejected: 'Не берём' }, VALUE = { yes: 'да', weak: 'слабо', no: 'нет', unseen: 'не видно' };
const idea = (i) => `<li class="${i.verdict === 'chosen' ? 'chosen' : ''}">${i.image ? picture(i.image, i.name) : ''}<h2>${esc(i.name)}</h2><p>${esc(i.idea)}</p>${VERDICT[i.verdict] ? `<strong>${VERDICT[i.verdict]}</strong>` : ''}${i.why || i.risk ? `<small>${esc(i.why || `Риск: ${i.risk}`)}</small>` : ''}</li>`;
const table = (m) => `<div class="matrix"><table><thead><tr><td></td>${m.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${m.items.map((r) => `<tr><th scope="row">${esc(String(r.title ?? '').replace(/^R\d+:\s*/, ''))}</th>${m.cols.map((_, i) => `<td>${VALUE[r.values?.[i]] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

export default function ideas({ s }) {
  if (!s.ideas.length && !s.tables.length) return null;
  return { main: `${s.ideas.length ? `<ul class="ideas">${s.ideas.map(idea).join('')}</ul>` : ''}${s.tables.map(table).join('')}`, images: s.ideas.map((i) => i.image).filter(Boolean) };
}
