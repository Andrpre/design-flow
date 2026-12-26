// Страницы доски. Адрес: #/t/<задача>, #/t/<задача>/shot/<макет>/<версия>, #/t/<задача>/letter/<круг>, #/b/<бренд>, #/how.
// Модуль страницы: render({ t, d, brand, data, args }) → { title, head, main, aside, images? }. head, main и aside — разметка.
// t — задача, d — её досье из core/dossier.mjs, brand — бренд, args — хвост адреса. null вместо страницы — такой нет, покажем задачу.
import brand from './brand.mjs';
import guide from './guide.mjs';
import letter from './letter.mjs';
import shot from './shot.mjs';
import task from './task.mjs';

export const SCREENS = { task, shot, letter, brand, guide };
