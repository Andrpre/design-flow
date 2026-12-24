import { esc } from '../core/html.mjs';
import { chip, origin, picture, row, rows, slot } from '../parts.mjs';

const VERDICT = { chosen: ['Выбрано', 'on'], partly: ['Взяли часть', 'on'], rejected: ['Отклонено', ''] };

const refs = (list) => `<div class="refs">${list.map(picture).join('')}<p>${[...new Set(list.map(origin))].join('<br>')}</p></div>`;

// Ровно семь ячеек: по ним карточки в ряду выравниваются между собой (subgrid в blocks.css).
const card = (d, withPictures) => `<article class="${d.verdict === 'rejected' ? 'out' : ''}">${withPictures ? (d.image ? picture(d.image) : slot('Эскиза пока нет')) : '<div></div>'}<div class="from"><span>${d.image ? origin(d.image) : ''}</span>${VERDICT[d.verdict] ? chip(...VERDICT[d.verdict]) : ''}</div>
      <h3>${esc(d.name)}</h3><p class="by">${d.by === 'designer' ? 'Идея дизайнера' : 'Идея агента'}</p><p>${esc(d.idea)}</p><p class="risk">Риск: ${esc(d.risk)}</p>
      <div>${d.why ? `<p class="why">Почему: ${esc(d.why)}</p>` : ''}${d.refs?.length ? refs(d.refs) : ''}</div></article>`;

const dropped = (list) => `<h3 class="sub" style="margin-top:22px">Отклонили ещё на словах</h3>${rows(list.map((d) => row(esc(d.name), esc(d.idea) + (d.why ? `. Почему: ${esc(d.why)}` : ''))).join(''))}`;

export default {
  render(b) {
    const withPictures = b.items.some((d) => d.image);
    const words = b.items.filter((d) => d.verdict === 'rejected' && !d.image);
    const small = words.length < b.items.length ? words : []; // отклонили всё → показываем карточками
    const cards = b.items.filter((d) => !small.includes(d));
    return `<div class="gallery dirs ${withPictures ? '' : 'plain'}">${cards.map((d) => card(d, withPictures)).join('')}</div>${small.length ? dropped(small) : ''}`;
  },
};
