// Точка входа: получить данные, нарисовать, слушать кнопки и адрес.
import { listen } from './actions.mjs';
import { watch } from './core/data.mjs';
import { connection, render } from './shell.mjs';

let data = null;

listen({ rerender: () => render(data) });
addEventListener('hashchange', () => { if (data && location.hash !== '#content') render(data); });

// Ждём свой шрифт, чтобы текст не перестраивался на глазах. Не дольше полсекунды.
await Promise.race([document.fonts.load('400 16px Onest', 'Аa'), new Promise((r) => { setTimeout(r, 500); })]).catch(() => {});
watch({
  onData: (next) => { const first = !data; data = next; return render(data, !first); },
  onAlive: () => connection(true),
  onLost: () => connection(false),
});
