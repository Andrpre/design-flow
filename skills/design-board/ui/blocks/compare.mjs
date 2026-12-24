import { figure } from '../parts.mjs';

export default { render: (b) => `<div class="compare">${b.items.map(figure).join('')}</div>` };
