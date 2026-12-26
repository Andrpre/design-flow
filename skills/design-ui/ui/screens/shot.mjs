// Макет: форматы, версии по датам и чем кончилось каждое замечание проверки.
import { count, date, esc, time } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { box, picture } from '../parts.mjs';
import { head, up } from './head.mjs';

const ANSWER = { fix: 'Правим', keep: 'Так задумано', later: 'Отложено' };
const end = (f) => (f.fixed === true ? 'Исправлено' : f.fixed === false ? 'Не исправлено' : ANSWER[f.answer] || 'Ещё не решено');
const number = (f, i) => /^F(\d+)$/.exec(f.id)?.[1] || i + 1;
const pin = (f, i) => (Number.isFinite(f.x) && Number.isFinite(f.y) ? `<span class="pin" aria-hidden="true" style="left:${f.x}%;top:${f.y}%">${esc(number(f, i))}</span>` : '');
const note = (f, i) => `<li class="note"><b>${esc(number(f, i))}</b><span>${esc(f.title)}<small>${end(f)}${f.why ? `: ${esc(f.why)}` : ''}</small></span></li>`;
const tabs = (label, items) => (items.length > 1 ? `<nav class="switch" aria-label="${label}">${items.map(([href, html, on]) => `<a href="${href}"${on ? ' aria-current="true"' : ''}>${html}</a>`).join('')}</nav>` : '');

function when(v, all) { // две версии за один день различаем по времени
  const day = date(v.date, true);
  return v.tag || (!day ? 'без даты' : all.filter((x) => date(x.date, true) === day).length > 1 ? `${day}, ${time(v.date)}` : day);
}

export default {
  render({ t, d, brand, args }) {
    const n = args[0] ? args[0] - 1 : 0, s = d.shots[n]; if (!s) return null;
    const v = s.versions[args[1] - 1] || s.versions.at(-1), all = s.versions;
    const formats = tabs('Макет', d.shots.map((x, i) => [to.shot(t, i), esc(x.name), i === n]));
    const versions = tabs('Версия', all.map((x, i) => [to.shot(t, n, i), `${esc(when(x, all))}${x.notes.length ? `<small>${count(x.notes.length, 'замечание', 'замечания', 'замечаний')}</small>` : ''}`, x === v]));
    return {
      title: s.name, head: head({ brand, crumbs: [up(t)], title: s.name }),
      main: `${formats || versions ? `<div class="tools">${formats}${versions}</div>` : ''}<div class="stage"><div class="frame">${picture(v, s.name)}${v.url ? v.notes.map(pin).join('') : ''}</div></div>`,
      aside: box('Замечания проверки', v.notes.map(note).join('')) + box('Общие замечания', d.notes.map(note).join('')),
      images: [v],
    };
  },
};
