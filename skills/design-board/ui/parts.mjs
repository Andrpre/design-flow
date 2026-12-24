// Общие кусочки разметки для экранов и блоков.
import { esc, isWeb } from './core/html.mjs';
import { sizeOf } from './core/images.mjs';

const FROM = { designer: 'Дизайнер', agent: 'Черновик агента', reference: 'Референс', generator: 'Генератор' };

export const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
/** kind: on — решено, hot — ждёт дизайнера, hold — отложено, пусто — остальное. */
export const chip = (text, kind = '') => `<span class="chip ${kind}">${esc(text)}</span>`;
/** title, text и extra — готовая разметка: пропустите данные через esc. */
export const row = (title, text, extra = '') => `<li><b>${title}</b>${text ? `<span>${text}</span>` : ''}${extra}</li>`;
export const rows = (html, cls = '') => `<ul class="rows${cls ? ` ${cls}` : ''}">${html}</ul>`;
export const subtitle = (html) => `<h3 class="sub">${html}</h3>`;
export const requirement = (r) => `${esc(r.text)}${r.guess ? ' <span class="guess">предположение</span>' : ''}`;
export const trouble = (title, text) => `<div class="trouble"><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
export const soon = (title, text) => `<div class="soon"><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
export const slot = (text) => `<div class="slot"><span>${esc(text)}</span></div>`;

/** Картинка, которая открывается крупно, или объяснение, почему её нет. */
export function picture(p) {
  if (!p) return '';
  if (!p.url) return slot(`Нет файла: ${p.label || p.file || 'картинка'}`);
  const s = sizeOf(p.url);
  if (s === null) return slot(`Не открывается: ${p.label || p.file}`);
  return `<button class="pic" data-zoom="${esc(p.url)}" data-label="${esc(p.label)}" aria-label="Открыть крупно: ${esc(p.label)}"><img src="${esc(p.url)}" alt="${esc(p.label)}"${s ? ` width="${s[0]}" height="${s[1]}"` : ''}></button>`;
}
/** Откуда картинка. У чужих и сгенерированных виден источник. */
export const origin = (p) => (p?.source ? `${FROM[p.from] || 'Источник'}: ${isWeb(p.source) ? link(p.source, new URL(p.source).hostname) : esc(p.source)}` : esc(FROM[p?.from] || ''));
export const figure = (p) => `<figure>${picture(p)}<figcaption><h3>${esc(p.label)}</h3><p>${origin(p)}</p></figcaption></figure>`;
