// Оболочка: боковая панель и выбор страницы по адресу. Содержимое рисуют страницы из screens/.
import { $, patch } from './core/dom.mjs';
import { dossier } from './core/dossier.mjs';
import { count, esc } from './core/html.mjs';
import { preload } from './core/images.mjs';
import { to } from './core/links.mjs';
import { empty, icon, mono, trouble } from './parts.mjs';
import { SCREENS } from './screens/index.mjs';
import { head, nameOf, place } from './screens/head.mjs';

/** Что открыто: бренд или задача со страницей. Незнакомый адрес ведёт к первой задаче. */
export function where({ tasks, brands }, hash) {
  const [, kind, id, screen = 'task', ...args] = hash.split('/');
  if (kind === 'how' || !tasks.length && !brands.length) return { screen: 'guide', args: [] }; // пока пусто, показываем, как всё устроено
  if (kind === 'b') { const brand = brands.find((b) => b.id === id) || brands[0]; if (brand) return { screen: 'brand', brand, args: [] }; }
  const t = (kind === 't' && tasks.find((x) => x.id === id)) || tasks.find((x) => !x.archivedAt) || tasks[0];
  return { t, screen: ['shot', 'letter'].includes(screen) ? screen : 'task', brand: brands.find((b) => b.id === t?.brand), args };
}

let archive = false; // раскрыт ли архив
export const toggleArchive = () => { archive = !archive; };
let last = null; // задача, к которой вернёт переключатель

function side({ tasks, brands }, at) {
  const on = at.screen === 'brand', here = (x) => (x === (on ? at.brand : at.t) ? ' aria-current="page"' : '');
  if (at.t) last = at.t;
  const back = tasks.find((x) => x.id === last?.id) || tasks.find((x) => !x.archivedAt) || tasks[0], ofBrand = on ? at.brand : at.brand || brands[0];
  const line = (t) => `<li><a href="${to.task(t)}"${here(t)}><span>${esc(nameOf(t))}<small>${esc(brands.find((b) => b.id === t.brand)?.name || 'Без бренда')}</small></span><em>${esc(t.archivedAt ? '' : place(t))}</em></a></li>`;
  const mark = (b) => `<li><a href="${to.brand(b)}"${here(b)}>${mono(b)}<span>${esc(b.name)}<small>${count(tasks.filter((t) => t.brand === b.id).length, 'задача', 'задачи', 'задач')}</small></span></a></li>`;
  const stored = tasks.filter((x) => x.archivedAt), open = archive || Boolean(at.t?.archivedAt);
  if (at.screen === 'guide') $('#how').setAttribute('aria-current', 'page'); else $('#how').removeAttribute('aria-current');
  $('#switch').hidden = !brands.length;
  patch($('#switch'), brands.length ? `<a href="${back ? to.task(back) : '#/'}"${at.t ? ' aria-current="true"' : ''}>Задачи</a><a href="${to.brand(ofBrand)}"${on ? ' aria-current="true"' : ''}>Бренды</a>` : '');
  patch($('#list'), on ? brands.map(mark).join('') : tasks.filter((x) => !x.archivedAt).map(line).join(''));
  patch($('#archive'), !on && stored.length ? `<button data-archive data-key="archive" aria-expanded="${open}">${icon('box')}<span>Архив</span><em>${stored.length}</em></button>${open ? `<ul class="list">${stored.map(line).join('')}</ul>` : ''}` : '');
}

function page(data, at) {
  if (at.screen === 'brand' || at.screen === 'guide') return SCREENS[at.screen].render({ ...at, data });
  const { t } = at;
  if (!t) return { title: 'Задач пока нет', head: head({ title: 'Задач пока нет' }), main: empty('Начните с чата', 'Напишите агенту /design-task и опишите задачу своими словами.'), aside: '' };
  if (t.error) return { title: nameOf(t), head: head({ title: nameOf(t) }), main: trouble(`Задача не читается. ${t.error}`), aside: '' };
  const all = { ...at, data, d: dossier(t) };
  return SCREENS[at.screen].render(all) || SCREENS.task.render(all);
}

let shown = '', run = 0;
/** fresh: данные обновились сами, а не дизайнер что-то открыл. */
export async function render(data, fresh = false) {
  const me = ++run, at = where(data, location.hash);
  let p = page(data, at);
  if (p.images?.length) { await preload(p.images); if (me !== run) return; p = page(data, at); } // размеры узнали, пока грузились; открыли другое — выходим
  side(data, at);
  const changed = [patch($('#head'), p.head), patch($('#main'), p.main), patch($('#aside'), p.aside)].some(Boolean);
  $('#aside').hidden = !p.aside; document.title = `${p.title} — design-flow`;
  const key = [at.screen, at.t?.id || at.brand?.id, at.args[0]].join('/');
  if (key !== shown) { $('#content').scrollTop = 0; if (matchMedia('(max-width: 860px)').matches) scrollTo(0, 0); if (shown) $('#live').textContent = p.title; document.querySelector('#list [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } else if (fresh && changed) $('#live').textContent = 'Данные обновились';
  shown = key;
}

export const connection = (alive) => { $('#off').hidden = alive; };
