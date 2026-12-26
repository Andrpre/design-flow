// Проверка: снимок с метками, рядом замечания и чем каждое кончилось.
import { date, esc } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { picture, tabs } from '../parts.mjs';

const ANSWER = { fix: 'Правим', keep: 'Так задумано', later: 'Отложено' };
const end = (f) => (f.fixed === true ? 'Исправлено' : f.fixed === false ? 'Не исправлено' : ANSWER[f.answer] || 'Ещё не решено');
const number = (f, i) => /^F(\d+)$/.exec(f.id)?.[1] || i + 1;
const pin = (f, i) => (Number.isFinite(f.x) && Number.isFinite(f.y) ? `<span class="pin" aria-hidden="true" style="left:${f.x}%;top:${f.y}%">${esc(number(f, i))}</span>` : '');
const note = (f, i) => `<li class="note"><b>${esc(number(f, i))}</b><div>${esc(f.title)}<strong>${end(f)}</strong>${f.why ? `<small>${esc(f.why)}</small>` : ''}</div></li>`;

export default function check({ t, s, open }) {
  if (!s.checks.length) return null;
  const n = s.checks[open.check] ? open.check : 0, b = s.checks[n], twice = (x) => s.checks.filter((y) => y.image?.label === x.image?.label).length > 1;
  const name = (x) => (x.image ? [x.image.label, twice(x) && date(x.image.date, true)].filter(Boolean).join(', ') : 'Без снимка');
  const notes = `<ul class="notes" aria-label="Замечания">${b.items.map(note).join('') || '<li class="note">Замечаний нет</li>'}</ul>`;
  return {
    main: tabs('Снимки', s.checks.map((x, i) => [to.at(t, s, { check: i }), `${esc(name(x))}<small>${x.items.length}</small>`, i === n])) + (b.image ? `<div class="check"><div class="stage"><div class="frame">${picture(b.image, b.image.label)}${b.image.url ? b.items.map(pin).join('') : ''}</div></div>${notes}</div>` : notes),
    images: b.image ? [b.image] : [],
  };
}
