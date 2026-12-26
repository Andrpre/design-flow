// Страницы доски. Адрес: #/t/<задача>/<этап>, #/b/<бренд>, #/how.
// Модуль страницы: render({ t, d, brand, data, stage, args }) → { title, head, main, aside, images? }. head, main и aside — разметка.
// t — задача, d — её досье из core/dossier.mjs, brand — бренд, stage и args — этап и хвост из адреса.
import brand from './brand.mjs';
import guide from './guide.mjs';
import task from './task.mjs';

export const SCREENS = { task, brand, guide };
