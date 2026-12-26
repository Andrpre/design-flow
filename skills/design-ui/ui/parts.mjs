// Общие кусочки разметки для страниц.
import { date, esc, isWeb, time } from './core/html.mjs';
import { sizeOf } from './core/images.mjs';

const ICONS = {
  text: '<path d="M5 3h7l3 3v11H5z"/><path d="M8 9h4M8 12h4"/>', mail: '<rect x="3" y="5" width="14" height="10.5" rx="1.5"/><path d="m3.5 6 6.5 5 6.5-5"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><circle cx="7.5" cy="8" r="1.2"/><path d="m4 15 4-4 3 3 2-2 3.5 3.5"/>', clock: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.500V10l2.300 1.500"/>',
  link: '<path d="M8.500 11.500a3 3 0 0 0 4.300 0l2.500-2.500a3 3 0 0 0-4.300-4.300l-.8.8"/><path d="M11.500 8.500a3 3 0 0 0-4.300 0L4.700 11A3 3 0 0 0 9 15.300l.8-.8"/>',
  box: '<path d="M3.500 7.500h13V16h-13zM3 4h14v3.500H3zM8 10.500h4"/>', right: '<path d="m8 5 5 5-5 5"/>', check: '<path d="m4.500 10.500 3.500 3.500 7.500-8"/>',
};
export const icon = (name) => `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true">${ICONS[name]}</svg>`;
export const iconOf = (name) => (/\.(png|jpe?g|webp|gif|avif|svg)(\?|$)/i.test(name || '') ? 'image' : 'text');

const out = (href, html) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${html}</a>`;
/** Текст из файла: адреса становятся ссылками, остальное экранируется. */
export const prose = (s) => String(s ?? '').split(/(https?:\/\/[^\s<>"«»)]+)/).map((x) => (isWeb(x) ? out(x, esc(x.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))) : esc(x))).join('');

/** Знак бренда: логотип из его папки или первая буква. */
export const mono = (b, cls = '') => `<span class="mono ${cls}" aria-hidden="true">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : esc([...b.name][0].toUpperCase())}</span>`;

/** Строка документа: подпись слева, текст справа. items — готовая разметка. */
export const row = (title, items, cls = '') => `<section class="row ${cls}"><h2>${esc(title)}</h2><ul>${items.map((x) => `<li>${x}</li>`).join('')}</ul></section>`;
/** Текст и пояснение под ним. */
export const pair = (a, b) => `${prose(a)}${b ? `<small>${prose(b)}</small>` : ''}`;
export const box = (title, html) => (html ? `<section class="box"><h2>${esc(title)}</h2><ul>${html}</ul></section>` : '');
/** Материал или файл: значок, название, пометка справа. here — страница доски, иначе новое окно. */
export function item({ name, title, href, here, note, meta, cls = '' }) {
  const html = `${icon(name)}<span>${esc(title)}${note ? `<small>${esc(note)}</small>` : ''}</span>${meta ? `<em>${esc(meta)}</em>` : ''}`;
  return `<li class="item ${cls}">${!href ? `<div>${html}</div>` : here ? `<a href="${esc(href)}">${html}</a>` : out(href, html)}</li>`;
}
export const trouble = (text) => `<p class="trouble">${esc(text)}</p>`;
export const empty = (title, text) => `<div class="empty"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
const slot = (text) => `<div class="slot">${esc(text)}</div>`;
const FROM = { designer: 'макет дизайнера', agent: 'собрал агент', reference: 'чужая работа', generator: 'сделано генератором' };
export const from = (p) => [FROM[p.from], ['reference', 'generator'].includes(p.from) && p.source].filter(Boolean).join(': ');
/** Подпись версии. Две за один день различаем по времени. */
export function when(v, all) {
  const day = date(v.date);
  return v.tag || (!day ? 'Без даты' : all.filter((x) => date(x.date) === day).length > 1 ? `${day}, ${time(v.date)}` : day);
}
/** Переключатель: [[адрес, разметка, выбран ли]]. Один пункт переключать незачем. */
export const tabs = (label, items) => (items.length > 1 ? `<nav class="switch" aria-label="${label}">${items.map(([href, html, on]) => `<a href="${href}"${on ? ' aria-current="true"' : ''}>${html}</a>`).join('')}</nav>` : '');

const lost = (p) => (!p.url ? `Нет файла: ${p.label || p.file}` : sizeOf(p.url) === null ? `Не открывается: ${p.label || p.file}` : '');
/** Миниатюра-ссылка: экран или прежняя версия. */
export function thumb(p, { href, name, note, on }) {
  const s = sizeOf(p.url), ratio = s ? Math.min(3, Math.max(0.4, s[0] / s[1])) : 0.7;
  return `<li class="thumb" style="--ratio:${ratio.toFixed(3)}"><a href="${esc(href)}"${on ? ' aria-current="true"' : ''}>${lost(p) ? slot('Нет файла') : `<img src="${esc(p.url)}" alt="">`}<span>${esc(name)}${note ? `<small>${esc(note)}</small>` : ''}</span></a></li>`;
}
/** Макет крупно, по нажатию — на весь экран. */
export const picture = (p, name) => (lost(p) ? slot(lost(p)) : `<button class="pic" data-zoom="${esc(p.url)}" data-label="${esc(name)}" data-key="zoom" aria-label="Открыть крупно: ${esc(name)}"><img src="${esc(p.url)}" alt="${esc(name)}"></button>`);
