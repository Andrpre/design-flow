// Что доска знает о задаче, кроме самих данных: чей ход и какой этап открыт.
export const TURN = { you: 'Ваш ход', agent: 'Работает агент', wait: 'Ждём других', done: 'Завершена', stored: 'В архиве', bad: 'Не читается' };
export const turnOf = (t) => (t.error ? 'bad' : t.archivedAt ? 'stored' : t.closedAt ? 'done' : { designer: 'you', agent: 'agent', others: 'wait' }[t.turn?.who] || 'agent');
export const nameOf = (t) => t.title || t.id;

export function currentStage(t) {
  const now = t.stages.findIndex((s) => s.status === 'now');
  return now >= 0 ? now : t.closedAt ? t.stages.length - 1 : Math.max(0, t.stages.findIndex((s) => s.status === 'next'));
}

const picked = {}; // этап, который дизайнер открыл сам; за текущим доска следует без него
export const openStage = (t) => { const i = t.stages.findIndex((s) => s.id === picked[t.id]); return i >= 0 ? i : currentStage(t); };
export const pickStage = (t, id) => { if (t.stages[currentStage(t)]?.id === id) delete picked[t.id]; else picked[t.id] = id; };
