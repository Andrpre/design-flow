// Что агент помнит о бренде во всех его задачах.
import { esc, isWeb } from '../core/html.mjs';
import { part } from '../core/paint.mjs';
import { link, row, rows } from '../parts.mjs';

// Адреса в тексте становятся ссылками, остальное экранируется.
const text = (s) => s.split(/(https?:\/\/[^\s<>"«»)]+)/).map((x) => (isWeb(x) ? link(x, x.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)) : esc(x))).join('');
function line(s) {
  const m = /^(B\d+): (.*?)(?:\. Почему: (.*?))?(?: \((\d{4}-\d\d-\d\d[^)]*)\)(.*))?$/.exec(s);
  return m ? row(`${esc(m[1])}. ${text(m[2])}`, text([m[3], m[5]?.replace(/^\. /, '')].filter(Boolean).join('. '))) : `<li><span class="fact">${text(s)}</span></li>`;
}

export default {
  id: 'brand', name: 'Бренд',
  has: (t) => Boolean(t.brand),
  render(t) {
    const b = t.brand;
    if (!b?.sections.length) return { cls: 'one', parts: [part('empty', 'section', b?.missing ? '<h2>Память бренда не нашлась</h2><p>Попросите агента проверить задачу.</p>' : '<h2>Пока пусто</h2><p>Агент запишет сюда дизайн-систему, правила и особенности бренда. Они пригодятся в следующих задачах.</p>')] };
    return { cls: 'context', parts: [
      part('goal', 'section', `<h2>${esc(b.name)}</h2><p>Агент помнит это во всех задачах бренда.</p>`),
      ...b.sections.map((s) => part('', 'section', `<h2>${esc(s.title)}</h2>${rows(s.items.map(line).join(''))}`)),
    ] };
  },
};
