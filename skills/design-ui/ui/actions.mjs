// Что делают кнопки. Кнопка с data-<имя> вызывает действие с этим именем.
import { esc } from './core/html.mjs';
import { $ } from './core/dom.mjs';
import { toggleArchive } from './shell.mjs';

export const ACTIONS = {
  archive(_, { rerender }) { toggleArchive(); rerender(); },
  zoom(button) {
    $('#zoom').innerHTML = `<img src="${esc(button.dataset.zoom)}" alt="${esc(button.dataset.label)}"><button class="close" data-close autofocus>Закрыть</button>`;
    $('#zoom').showModal();
  },
  close() { $('#zoom').close(); },
};

export function listen(app) {
  document.addEventListener('click', (e) => {
    const button = e.target.closest('button'), name = button && Object.keys(ACTIONS).find((a) => a in button.dataset);
    if (name) ACTIONS[name](button, app);
  });
  $('#zoom').addEventListener('click', (e) => { if (e.target.id === 'zoom') e.target.close(); });
}
