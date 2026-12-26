// Оболочка: список задач, шапка с вкладками, подсказка внизу. Содержимое рисуют разделы.
import { esc } from './core/html.mjs';
import { $, paint, part, patch } from './core/paint.mjs';
import { preload } from './core/images.mjs';
import { TURN, nameOf, turnOf } from './core/task.mjs';
import { SCREENS, screenBy } from './screens/index.mjs';

/** Адрес: #<задача>/<раздел>. */
export function where(tasks) {
  const [id, screen] = location.hash.slice(1).split('/');
  return { t: tasks.find((x) => x.id === id) || tasks[0], screen: screenBy(screen) };
}

const card = (t) => `<li><a href="#${t.id}/${SCREENS[0].id}" data-id="${t.id}"><span class="cover">${t.cover ? `<img src="${esc(t.cover)}" alt="">` : esc([...String(nameOf(t))][0].toUpperCase())}</span><span class="name"><span>${esc(nameOf(t))}</span><small class="${turnOf(t)}">${TURN[turnOf(t)]}</small></span></a></li>`;

function side(tasks, t) {
  const open = tasks.filter((x) => !x.closedAt), closed = tasks.filter((x) => x.closedAt), strip = $('#tasks'), scroll = strip.scrollLeft;
  const focus = strip.contains(document.activeElement) && document.activeElement.dataset.id;
  if (patch(strip, open.map(card).join('') + (closed.length ? `<li class="group">Завершённые</li>${closed.map(card).join('')}` : ''))) {
    strip.scrollLeft = scroll; if (focus) strip.querySelector(`[data-id="${focus}"]`)?.focus({ preventScroll: true });
  }
  strip.querySelectorAll('a').forEach((a) => (a.dataset.id === t.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  const on = strip.querySelector('[aria-current]').parentElement;
  if (strip._on !== t.id && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = on.offsetLeft - strip.offsetLeft;
  strip._on = t.id;
}

function header(title, kind, tabs) {
  $('#title').textContent = title; $('#kind').textContent = kind || '';
  $('#tabs').hidden = !tabs; patch($('#tabs'), tabs);
}
const message = (title, ...text) => ({ cls: 'one', parts: [part('empty', 'section', `<h2>${title}</h2>${text.map((p) => `<p>${p}</p>`).join('')}`)] });

let shown = '', run = 0;
/** fresh: данные обновились сами, а не дизайнер что-то открыл. */
export async function render(tasks, fresh = false) {
  const me = ++run, view = $('#view');
  if (!tasks.length) {
    header('Задач пока нет', '', ''); patch($('#tasks'), ''); shown = '';
    return paint(view, message('Начните с чата', 'Напишите агенту /design-task и опишите задачу своими словами. Она появится здесь сама.'));
  }
  const { t, screen } = where(tasks), key = `${t.id}/${screen.id}`;
  if (!t.error && screen.images) await preload(screen.images(t));
  if (me !== run) return; // пока грузились картинки, открыли другое
  side(tasks, t);
  header(nameOf(t), t.kind, t.error ? '' : SCREENS.map((s) => `<a href="#${t.id}/${s.id}" ${s === screen ? 'aria-current="page"' : ''}>${s.name}</a>`).join(''));
  document.title = `${nameOf(t)} — доска дизайна`;
  if (t.error) paint(view, message('Задача не читается', esc(t.error), 'Попросите агента проверить её файлы.'));
  else paint(view, screen.render(t), fresh && key === shown);
  if (key !== shown) { $('#content').scrollTop = 0; if (shown) $('#live').textContent = `${nameOf(t)}: ${screen.name}`; } else if (fresh) $('#live').textContent = 'Доска обновилась';
  shown = key;
}

export function connection(alive) {
  $('#hint').textContent = alive ? 'Доска только показывает. Менять задачу нужно в чате с вашим агентом.' : 'Доска остановлена, на экране последние данные. Попросите агента открыть её снова: /design-board';
  $('#hint').classList.toggle('off', !alive);
}
