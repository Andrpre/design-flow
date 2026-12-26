// Бриф как записан, вопросы и материалы задачи.
import { date, esc } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { box, iconOf, item, pair, prose, row } from '../parts.mjs';
import { roundName } from './letter.mjs';

const same = (a, b) => a && b && a.split('?')[0] === b.split('?')[0];
/** Номера требований и пометки нужны агенту, на доске их нет. */
const clean = (s) => s.replace(/^R\d+:\s*/, '').replace(/\s*\(предположение\)\.?$/i, '');

function materials(t, d) {
  const letters = d.stages.flatMap((s) => s.rounds.map((b, n) => ({ b, n, href: to.at(t, s, { round: n }) })));
  const mail = ({ b, n, href }, title = roundName(b, n), day = b.letter?.date) => item({ name: 'mail', title, href, here: true, meta: date(day, true) });
  const saved = t.sources.filter((s) => s.status !== 'waiting').map((s) => {
    const l = letters.find(({ b }) => same(b.letter?.url, s.url)), web = !s.url && /^https?:/i.test(s.link || '');
    return l ? mail(l, s.title, s.date) : item({ name: web ? 'link' : iconOf(s.file), title: s.title, href: s.url || (web && s.link), note: s.note, meta: s.file && !s.url ? 'файла нет' : date(s.date, true) });
  });
  const rounds = letters.filter(({ b }) => !t.sources.some((s) => same(b.letter?.url, s.url))).map((l) => mail(l));
  const asked = t.request && !t.sources.some((s) => same(s.url, t.request.url)) ? [item({ name: 'text', title: 'Запрос', href: t.request.url, meta: date(t.request.date, true) })] : [];
  const waiting = t.sources.filter((s) => s.status === 'waiting').map((s) => item({ name: 'clock', title: s.title, note: s.note, meta: 'ждём', cls: 'wait' }));
  return [...rounds, ...saved, ...asked, ...waiting].join('');
}

export default function brief({ t, d, s }) {
  if (s.id !== 'brief') return null;
  const doc = [
    ...(t.brief.length ? t.brief.map((x) => row(x.title, x.items.map((i) => prose(clean(i))), x.title === 'Цель' ? 'goal' : '')) : t.request?.lines.length ? [row('Запрос', [t.request.lines.map(prose).join('<br>')])] : []),
    ...(t.questions.length ? [row('Вопросы', t.questions.map((q) => pair([q.to, q.text].filter(Boolean).join(': '), q.answer ?? 'Ждём ответа')))] : []),
  ].join('');
  return { main: doc && `<div class="doc">${doc}</div>`, aside: box('Материалы', materials(t, d)) };
}
