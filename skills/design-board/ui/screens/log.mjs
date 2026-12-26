import { date, esc } from '../core/html.mjs';
import { part } from '../core/paint.mjs';

const decision = (d) => part('', 'li', `<time>${esc(date(d.date))}</time><div><h2>${esc(d.text)}</h2>${d.why ? `<p>${esc(d.why)}</p>` : ''}${d.rule ? `<p>Запомнили для бренда: ${esc(d.rule)}</p>` : ''}</div>`);
const nothing = part('empty', 'section', '<h2>Решений пока нет</h2><p>Агент записывает сюда развилки, отказы и договорённости.</p>');

export default {
  id: 'log', name: 'Решения',
  render: (t) => (t.decisions.length ? { cls: 'log', tag: 'ol', parts: [...t.decisions].reverse().map(decision) } : { cls: 'one', parts: [nothing] }),
};
