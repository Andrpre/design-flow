// Что делают кнопки. Кнопка с data-<имя> вызывает действие с этим именем.
import { esc } from './core/html.mjs';
import { $ } from './core/paint.mjs';
import { pickStage } from './core/task.mjs';
import { toggleArchive } from './shell.mjs';

export const ACTIONS = {
  step(button, { task, rerender }) { pickStage(task(), button.dataset.step); rerender(); },
  archive(_, { rerender }) { toggleArchive(); rerender(); },
  zoom(button) {
    $('#zoom').innerHTML = `<img src="${esc(button.dataset.zoom)}" alt="${esc(button.dataset.label)}"><button class="close" data-close autofocus>Закрыть</button>`;
    $('#zoom').showModal();
  },
  close() { $('#zoom').close(); },
  async copy(button) {
    let ok = true;
    try { await navigator.clipboard.writeText(button.dataset.copy); } catch { ok = false; getSelection().selectAllChildren(button.previousElementSibling); }
    button.textContent = ok ? 'Скопировано' : 'Выделено'; $('#live').textContent = button.textContent;
    setTimeout(() => { button.textContent = 'Скопировать'; }, 1600);
  },
};

export function listen(app) {
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button'), name = button && Object.keys(ACTIONS).find((a) => a in button.dataset);
    if (name) ACTIONS[name](button, app);
  });
  $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') e.target.close(); });
}
