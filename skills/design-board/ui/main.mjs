// Точка входа: получить данные, нарисовать, слушать кнопки и адрес.
import { listen } from './actions.mjs';
import { watch } from './core/data.mjs';
import { connection, render, where } from './shell.mjs';

let tasks = null;

listen({ task: () => where(tasks).t, rerender: () => render(tasks) });
addEventListener('hashchange', () => { if (tasks && location.hash !== '#content') render(tasks); });

// Ждём свой шрифт, чтобы текст не перестраивался на глазах. Не дольше полсекунды.
await Promise.race([document.fonts.load('600 16px Geologica', 'Аa'), new Promise((r) => { setTimeout(r, 500); })]).catch(() => {});
watch({
  onTasks: (next) => { const first = !tasks; tasks = next; return render(tasks, !first); },
  onAlive: () => connection(true),
  onLost: () => connection(false),
});
