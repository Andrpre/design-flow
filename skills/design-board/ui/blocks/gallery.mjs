import { figure, slot } from '../parts.mjs';

const MAX_SLOTS = 24;

export default {
  render(b) {
    const left = Math.max(0, Math.min(MAX_SLOTS, (b.expected || 0) - b.items.length));
    return `<div class="gallery">${b.items.map(figure).join('')}${slot('Готовится').repeat(left)}</div>`;
  },
};
