import { esc, num } from '../core/html.mjs';
import { sizeOf } from '../core/images.mjs';
import { chip, picture } from '../parts.mjs';

const ANSWER = { fix: ['В работе', ''], keep: ['Так задумано', ''], later: ['Отложено', 'hold'] };
const state = (f) => (f.fixed === true ? ['Исправлено', 'on'] : f.fixed === false ? ['Не исправлено', 'hot'] : ANSWER[f.answer] || ['Ждёт ответа', 'hot']);
const settled = (f) => f.fixed === true || (f.answer === 'keep' && f.fixed !== false);
const number = (f, i) => /^F(\d+)$/.exec(f.id)?.[1] || i + 1;

// Принципы проверки удобства. Те же ключи проверяет review.mjs.
export const RULES = {
  status: 'видно, что происходит', language: 'говорит языком человека', exit: 'можно отменить и вернуться', consistency: 'одинаковое выглядит одинаково',
  prevention: 'предупреждает ошибки', recall: 'не заставляет помнить', speed: 'быстро для опытных', focus: 'ничего лишнего',
  recovery: 'помогает исправить ошибку', help: 'подсказка там, где нужна', load: 'не перегружает выбором',
};

function proof(f) {
  const norm = f.norm ? `. ${f.norm}` : '';
  if (f.basis === 'measured' && f.measure) {
    const { type, value, need, unit } = f.measure;
    return `Измерено: ${type === 'contrast' ? `контраст ${num(value)} : 1, нужно от ${num(need)} : 1` : `${num(value)}, нужно ${num(need)} ${unit || ''}`}${norm}`;
  }
  if (f.axis === 'rules') return `Правило бренда${f.req ? ` ${f.req}` : ''}`;
  if (f.req) return `Требование ${f.req}`;
  if (f.axis === 'ux') return [Object.hasOwn(RULES, f.rule ?? '') && `Удобство: ${RULES[f.rule]}`, f.step && `Где споткнётся: ${f.step}`].filter(Boolean).join('. ');
  if (f.axis === 'file') return f.layer ? `Слой: ${f.layer}` : '';
  return f.norm || '';
}

const pin = (f, i) => (Number.isFinite(f.x) && Number.isFinite(f.y) ? `<span class="pin ${settled(f) ? 'ok' : ''}" aria-hidden="true" style="left:${f.x}%;top:${f.y}%">${number(f, i)}</span>` : '');
const note = (f, i) => `<li data-n="${number(f, i)}" class="${settled(f) ? 'ok' : ''}"><div class="top">${chip(...state(f))}${f.weight === 'major' ? chip('Важно') : ''}</div><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p>${f.fix && !settled(f) ? `<p class="fix">Предлагаю: ${esc(f.fix)}</p>` : ''}${f.why ? `<p>${f.answer === 'later' ? 'Отложено' : 'Почему'}: ${esc(f.why)}</p>` : ''}${proof(f) ? `<p class="proof">${esc(proof(f))}</p>` : ''}</li>`;

export default {
  render(b) {
    const size = b.image?.url && sizeOf(b.image.url);
    const shape = !b.image ? 'none' : size && size[0] > size[1] * 1.2 ? 'wide' : '';
    const shot = b.image ? `<div class="pins"><div class="frame">${picture(b.image)}${size ? b.items.map(pin).join('') : ''}</div><p class="snap">${esc(b.image.label)}${b.old ? ', прошлая версия' : ''}</p></div>` : '';
    return `<div class="findings ${shape}">${shot}
        <ol>${b.items.map(note).join('')}</ol></div>`;
  },
  // Свежий снимок первым, прежний с тем же названием помечен как прошлая версия.
  arrange(blocks) {
    const seen = new Set();
    return [...blocks].reverse().map((b) => { const name = b.image?.label, old = seen.has(name); seen.add(name); return { ...b, old }; });
  },
};
