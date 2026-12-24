import { esc } from '../core/html.mjs';
import { row, rows, subtitle } from '../parts.mjs';

export default { render: (b) => `${b.title ? subtitle(esc(b.title)) : ''}${rows(b.items.map((i) => row(esc(i.title), esc(i.text))).join(''))}` };
