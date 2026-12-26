import { esc } from '../core/html.mjs';
import { chip, link, rows, subtitle } from '../parts.mjs';

const DO = { do: 'сделать', ask: 'уточнить', no: 'не делать' };
const VERDICT = { do: ['Делаем', ''], ask: ['Уточняем', 'hold'], no: ['Не делаем', ''] };
const KIND = { error: 'Ошибка', new: 'Новая работа', question: 'Вопрос', errand: 'Дело вне макета' };

const state = (p) => (p.done === true ? ['Сделано', 'on'] : p.done === false ? ['Не сделано', 'hot'] : VERDICT[p.verdict] || ['Ждёт решения', 'hot']);
const urgency = (p) => (p.done === true ? 5 : p.done === false ? 1 : { do: 2, ask: 3, no: 4 }[p.verdict] ?? 0); // сверху то, что ждёт дизайнера
const number = (id) => String(id).replace(/^P/, '№ ');
const line = (name, text) => (text ? `<p>${name}: ${esc(text)}</p>` : '');

function tags(p) {
  const against = p.req && p.verdict !== 'do' && (/^R\d+$/.test(p.req) ? `Спорит с ${p.req}` : `Спорит: ${p.req}`);
  const clash = p.clash?.length && `Спорит с ${[p.clash].flat().map(number).join(', ')}`;
  return [KIND[p.kind], against, clash].filter(Boolean).map((t) => chip(t)).join('');
}
function reason(p) {
  if (p.verdict) return line('Почему', p.why || (p.verdict === p.advice ? p.reason : ''));
  return p.advice ? `<p class="fix">Совет: ${DO[p.advice] || esc(p.advice)}${p.reason ? `. ${esc(p.reason)}` : ''}</p>` : '';
}
function before(p) {
  const was = Array.isArray(p.history) ? p.history.at(-1) : null, why = was?.why || was?.reason;
  return was?.verdict && !p.verdict ? line('Раньше решили', `${DO[was.verdict]}${why ? `. ${why}` : ''}`) : '';
}

const edit = (p) => `<li><div class="top">${p.id ? `<b>${esc(number(p.id))}</b>` : ''}${chip(...state(p))}${tags(p)}</div><h3>«${esc(p.quote)}»</h3>${(Array.isArray(p.also) ? p.also : []).map((q) => line(esc(q?.who || 'И ещё'), q?.quote)).join('')}${(Array.isArray(p.against) ? p.against : []).map((q) => line(`Против${q?.who ? `, ${esc(q.who)}` : ''}`, q?.quote)).join('')}${line('Заказчик ответил', p.answer)}<p>${esc(p.means)}</p>${reason(p)}${before(p)}${(p.verdict || p.advice) === 'ask' ? line('Вопрос заказчику', p.question) : ''}${p.who ? `<p class="proof">${esc(p.who)}</p>` : ''}</li>`;

export default {
  render: (b) => `${b.title ? subtitle(b.letterUrl ? link(b.letterUrl, b.title) : esc(b.title)) : ''}${rows([...b.items].sort((x, y) => urgency(x) - urgency(y)).map(edit).join(''), 'edits')}`,
  arrange: (blocks) => [...blocks].reverse(), // последний круг первым
};
