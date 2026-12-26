// Задача: макеты, бриф как записан, решения и материалы.
import { date, esc } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { box, empty, icon, iconOf, item, prose, row, thumb, trouble } from '../parts.mjs';
import { head, nameOf } from './head.mjs';

const same = (a, b) => a && b && a.split('?')[0] === b.split('?')[0];
/** Номера требований и пометки нужны агенту, на доске их нет. */
const clean = (s) => s.replace(/^R\d+:\s*/, '').replace(/\s*\(предположение\)\.?$/i, '');
export const roundName = (b, n) => b.title || `Правки заказчика, круг ${n + 1}`;

function route(t) {
  if (t.archivedAt) return `<p class="status">В архиве с ${esc(date(t.archivedAt))}</p>`;
  const steps = t.stages.filter((s) => s.status); if (!steps.length) return '';
  return `<ol class="route" aria-label="Этапы">${steps.map((s) => `<li class="${s.status === 'now' ? 'now' : ''}"${s.status === 'now' ? ' aria-current="step"' : ''}>${s.status === 'done' ? icon('check') : ''}${esc(s.name)}${s.status === 'done' ? '<span class="sr">, готово</span>' : ''}</li>`).join('')}</ol>`;
}

function materials(t, d) {
  const letters = d.rounds.map((b, n) => ({ b, n }));
  const link = (s) => letters.find(({ b }) => same(b.letter?.url, s.url));
  const rounds = letters.filter(({ b }) => !t.sources.some((s) => same(b.letter?.url, s.url))).map(({ b, n }) => item({ name: 'mail', title: roundName(b, n), href: to.letter(t, n), here: true, meta: date(b.letter?.date, true) }));
  const saved = t.sources.filter((s) => s.status !== 'waiting').map((s) => {
    const l = link(s), web = !s.url && /^https?:/i.test(s.link || '');
    if (l) return item({ name: 'mail', title: s.title, href: to.letter(t, l.n), here: true, meta: date(s.date, true) });
    return item({ name: web ? 'link' : iconOf(s.file), title: s.title, href: s.url || (web && s.link), note: s.note, meta: s.file && !s.url ? 'файла нет' : date(s.date, true) });
  });
  const refs = d.refs.map((i) => item({ name: 'image', title: i.label || 'Картинка', href: i.url, note: i.source, meta: i.url ? date(i.date, true) : 'файла нет' }));
  const asked = t.request && !t.sources.some((s) => same(s.url, t.request.url)) ? [item({ name: 'text', title: 'Запрос', href: t.request.url, meta: date(t.request.date, true) })] : [];
  const waiting = t.sources.filter((s) => s.status === 'waiting').map((s) => item({ name: 'clock', title: s.title, note: s.note, meta: 'ждём', cls: 'wait' }));
  return [...rounds, ...saved, ...refs, ...asked, ...waiting].join('');
}

const decision = (x) => `<li class="fact"><span>${esc(x.text)}</span>${x.why ? `<small>${esc(x.why)}</small>` : ''}<time>${esc(date(x.date))}</time></li>`;
const file = (f) => item({ name: iconOf(f.file), title: f.title, href: f.url, note: f.text, meta: !f.url ? 'файла нет' : f.ok ? '' : 'не проверен' });
const pair = (a, b) => `${prose(a)}${b ? `<small>${prose(b)}</small>` : ''}`;

export default {
  render({ t, d, brand }) {
    const shots = d.shots.length ? `<ul class="strip" aria-label="Макеты">${d.shots.map((s, n) => thumb(s.versions.at(-1), to.shot(t, n), s.name)).join('')}</ul>` : '';
    const doc = [
      ...(t.brief.length ? t.brief.map((s) => row(s.title, s.items.map((x) => prose(clean(x))), s.title === 'Цель' ? 'goal' : '')) : t.request?.lines.length ? [row('Запрос', [t.request.lines.map(prose).join('<br>')])] : []),
      ...(t.questions.length ? [row('Вопросы', t.questions.map((q) => pair([q.to, q.text].filter(Boolean).join(': '), q.answer ?? 'Ждём ответа')))] : []),
      ...d.lists.map((l) => row(l.title, l.items.map((i) => pair(i.title, i.text)))),
    ].join('');
    return {
      title: nameOf(t), head: head({ brand, crumbs: t.kind ? [`<span>${esc(t.kind)}</span>`] : [], title: nameOf(t), side: route(t) }),
      main: d.troubles.map(trouble).join('') + shots + (doc ? `<div class="doc">${doc}</div>` : shots ? '' : empty('Пока пусто', 'Бриф и макеты появятся здесь сами.')),
      aside: box('Решения', [...t.decisions].reverse().map(decision).join('')) + box('Готовые файлы', d.files.map(file).join('')) + box('Материалы', materials(t, d)),
      images: d.shots.map((s) => s.versions.at(-1)),
    };
  },
};
