// Шапка: путь, название и то, что справа.
import { esc } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { icon, mono } from '../parts.mjs';

export const nameOf = (t) => t.title || t.id;
/** Где задача сейчас: пара слов для списка. */
export const place = (t) => (t.error ? 'Не читается' : t.closedAt ? 'Завершена' : t.stages.find((s) => s.status === 'now')?.name || '');

export function head({ brand, crumbs = [], title, side = '' }) {
  const path = [brand && `<a href="${to.brand(brand)}">${mono(brand)}${esc(brand.name)}</a>`, ...crumbs].filter(Boolean);
  return `${path.length ? `<div class="crumbs">${path.join(icon('right'))}</div>` : ''}<div class="title"><h1>${esc(title)}</h1>${side}</div>`;
}
export const up = (t) => `<a href="${to.task(t)}">${esc(nameOf(t))}</a>`;
