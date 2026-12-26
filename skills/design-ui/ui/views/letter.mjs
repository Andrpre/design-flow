// Письмо заказчика целиком, напротив каждой просьбы — что решили. Открыт последний круг.
import { date, esc } from '../core/html.mjs';
import { layout } from '../core/letter.mjs';
import { to } from '../core/links.mjs';
import { tabs } from '../parts.mjs';

export const roundName = (b, n) => b.title || `Правки заказчика, круг ${n + 1}`;
const VERDICT = { do: 'Делаем', ask: 'Уточняем', no: 'Не делаем' };
const end = (p) => (p.done === true ? 'Сделано' : p.done === false ? 'Не сделано' : VERDICT[p.verdict] || 'Ещё не решено');
function answer(p) {
  const why = p.verdict && (p.why || (p.verdict === p.advice && p.reason));
  const lines = [p.kind === 'new' && 'Новая работа', p.verdict === 'ask' && p.question ? p.question : why, p.answer && `Заказчик ответил: «${p.answer}»`];
  return `<div class="end"><b>${end(p)}</b>${lines.filter(Boolean).map((x) => `<small>${esc(x)}</small>`).join('')}</div>`;
}
const line = (html, items) => `<div class="line${items.length ? ' asked' : ''}"><p>${html}</p>${items.length ? `<div>${items.map(answer).join('')}</div>` : ''}</div>`;

export default function letter({ t, s, open }) {
  if (!s.rounds.length) return null;
  const n = s.rounds[open.round] ? open.round : s.rounds.length - 1, b = s.rounds[n], { lines, rest } = layout(b.letter?.text, b.items);
  const many = tabs('Круг правок', s.rounds.map((x, i) => [to.at(t, s, { round: i }), `Круг ${i + 1}${x.letter ? `<small>${esc(date(x.letter.date, true))}</small>` : ''}`, i === n]).reverse());
  return { main: `${many}<section class="letter"><h2>${esc([roundName(b, n), date(b.letter?.date)].filter(Boolean).join(', '))}</h2>${lines.map((l) => line(l.bits.map((x) => (x.mark ? `<mark>${esc(x.text)}</mark>` : esc(x.text))).join(''), l.items)).join('')}${rest.map((p) => line(`«${esc(p.quote)}»`, [p])).join('')}</section>` };
}
