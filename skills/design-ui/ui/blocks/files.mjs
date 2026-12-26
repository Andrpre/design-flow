import { esc } from '../core/html.mjs';
import { chip, link, row, rows } from '../parts.mjs';

const state = (f) => (!f.url ? chip('Файла нет', 'hot') : f.ok ? chip('Проверен', 'on') : chip('Не проверен', 'hot'));

export default { render: (b) => rows(b.items.map((f) => row(f.url ? link(f.url, f.title) : esc(f.title), esc(f.text), state(f))).join('')) };
