// Разделы задачи, по порядку вкладок. Первый открывается сам.
// Модуль раздела: { id, name, render(task) → { cls, tag?, parts }, images?(task) → данные, чьи картинки нужны до показа,
// has?(task) → есть ли раздел у этой задачи }.
import brand from './brand.mjs';
import context from './context.mjs';
import log from './log.mjs';
import state from './state.mjs';

export const SCREENS = [state, context, brand, log];
export const screenBy = (id) => SCREENS.find((s) => s.id === id) || SCREENS[0];
