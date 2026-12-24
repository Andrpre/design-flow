import { esc } from '../core/html.mjs';

const VALUE = { yes: ['ok', 'Да'], weak: ['mid', 'Слабо'], no: ['no', 'Нет'], unseen: ['unseen', 'Не видно'] };

const cell = (v) => { const [cls, name] = VALUE[v] || ['unseen', v]; return `<td class="${cls}">${esc(name)}</td>`; };
const line = (r) => `<tr><th scope="row">${esc(r.title)}</th>${(Array.isArray(r.values) ? r.values : []).map(cell).join('')}</tr>`;

export default {
  render: (b) => `<div class="scroll"><table class="matrix"><thead><tr><th scope="col">Сверка с брифом</th>${(b.cols || []).map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.items.map(line).join('')}</tbody></table></div>`,
};
