// Было и стало рядом.
import { esc } from '../core/html.mjs';
import { from, picture } from '../parts.mjs';

export default function pairs({ s }) {
  if (!s.pairs.length) return null;
  const side = (i) => `<figure>${picture(i, i.label)}<figcaption><b>${esc(i.label)}</b> ${esc(from(i))}</figcaption></figure>`;
  return { main: s.pairs.map((p) => `<div class="stage pair">${p.map(side).join('')}</div>`).join(''), images: s.pairs.flat() };
}
