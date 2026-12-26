import { drawBlocks } from '../blocks/index.mjs';
import { date, esc } from '../core/html.mjs';
import { part } from '../core/paint.mjs';
import { TURN, currentStage, nameOf, openStage, turnOf } from '../core/task.mjs';
import { requirement, row, rows, soon, trouble } from '../parts.mjs';

function turn(t) {
  const text = t.archivedAt ? (t.closedAt ? `Закончили ${date(t.closedAt)}` : 'Убрали незаконченной') : t.closedAt ? `Закончили ${date(t.closedAt)}` : t.turn?.text || 'Агент не записал, чей ход';
  const phrase = t.archivedAt ? `Верни из архива «${nameOf(t)}»` : !t.closedAt && t.turn?.say;
  const say = phrase ? `<div class="say"><p>${t.archivedAt ? 'Чтобы вернуть, скажите агенту' : 'Например, скажите агенту'}</p><q>${esc(phrase)}</q><button data-copy="${esc(phrase)}">Скопировать</button></div>` : '';
  return `<p>${TURN[turnOf(t)]}</p><h2>${esc(text)}</h2>${say}`;
}

const STATUS = { done: 'Готово', now: 'Сейчас' };
function route(t) {
  const now = currentStage(t), open = openStage(t);
  const note = !t.stages.length ? 'Ещё не предложен' : t.approved ? '' : 'Предложен, ждёт вашего согласия';
  const step = (s, i) => `<li class="${s.status === 'done' ? 'past' : i === now ? `cur ${turnOf(t)}` : 'next'}"><button data-step="${esc(s.id)}" aria-pressed="${i === open}"><i aria-hidden="true"></i><span>${esc(s.name)}</span><small>${STATUS[s.status] || 'Впереди'}</small></button></li>`;
  return `<h2>Маршрут</h2>${note ? `<p class="note">${note}</p>` : ''}<ol>${t.stages.map(step).join('')}</ol>`;
}

const EMPTY = { now: 'Этап начат. Результат появится здесь, как только агент его запишет.', done: 'Этап закончен, но результат не записан.' };
function stage(t) {
  const s = t.stages[openStage(t)];
  if (!s) return soon('Маршрута пока нет', 'Агент предложит его, когда соберёт бриф.');
  if (s.id === 'brief' && t.brief?.goal) return `<h2>${esc(t.brief.goal)}</h2>${rows([...(t.brief.verify || []).map((x) => row('Проверьте', esc(x))), ...t.brief.reqs.map((r) => row(esc(r.id), requirement(r)))].join(''))}`;
  if (s.error) return `<h2>${esc(s.name)}</h2>${trouble('Файл результата не читается', `${s.error}. Попросите агента проверить задачу.`)}`;
  if (!s.result) return soon(s.name, EMPTY[s.status] || 'До этого этапа ещё не дошли.');
  return `<h2>${esc(s.result.title || s.name)}</h2>${s.status === 'next' ? '<p class="was">Этап сейчас не открыт. Это результат, записанный раньше.</p>' : ''}${drawBlocks(s.result.blocks)}`;
}

export default {
  id: 'state', name: 'Состояние',
  images: (t) => t.stages[openStage(t)]?.result,
  render: (t) => ({ cls: 'board', parts: [part(`now ${turnOf(t)}`, 'section', turn(t)), part('route', 'section', route(t)), part('stage', 'section', stage(t), 'id="stage"')] }),
};
