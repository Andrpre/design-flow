// Письмо заказчика целиком, напротив каждой просьбы — что решили.
import { date, esc } from '../core/html.mjs';
import { layout } from '../core/letter.mjs';
import { head, up } from './head.mjs';
import { roundName } from './task.mjs';

const VERDICT = { do: 'Делаем', ask: 'Уточняем', no: 'Не делаем' };
const end = (p) => (p.done === true ? 'Сделано' : p.done === false ? 'Не сделано' : VERDICT[p.verdict] || 'Ещё не решено');
function answer(p) {
  const why = p.verdict && (p.why || (p.verdict === p.advice && p.reason));
  const lines = [p.kind === 'new' && 'Новая работа', p.verdict === 'ask' && p.question ? p.question : why, p.answer && `Заказчик ответил: «${p.answer}»`];
  return `<div class="end"><b>${end(p)}</b>${lines.filter(Boolean).map((x) => `<small>${esc(x)}</small>`).join('')}</div>`;
}
const line = (html, items) => `<div class="line${items.length ? ' asked' : ''}"><p>${html}</p>${items.length ? `<div>${items.map(answer).join('')}</div>` : ''}</div>`;

export default {
  render({ t, d, brand, args }) {
    const n = args[0] ? args[0] - 1 : 0, b = d.rounds[n]; if (!b) return null;
    const { lines, rest } = layout(b.letter?.text, b.items);
    return {
      title: roundName(b, n), head: head({ brand, crumbs: [up(t)], title: roundName(b, n), side: b.letter ? `<time class="status">${esc(date(b.letter.date))}</time>` : '' }),
      main: `<div class="letter">${lines.map((l) => line(l.bits.map((x) => (x.mark ? `<mark>${esc(x.text)}</mark>` : esc(x.text))).join(''), l.items)).join('')}${rest.map((p) => line(`«${esc(p.quote)}»`, [p])).join('')}</div>`,
      aside: '',
    };
  },
};
