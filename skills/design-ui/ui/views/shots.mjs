// Макеты этапа: сверху все экраны, ниже выбранный крупно и рядом его прежние версии из любых этапов.
import { count, date, esc } from '../core/html.mjs';
import { to } from '../core/links.mjs';
import { from, picture, thumb, when } from '../parts.mjs';

export default function shots({ t, s, open }) {
  if (!s.shots.length) return null;
  const n = s.shots[open.shot] ? open.shot : 0, shot = s.shots[n], all = shot.versions, v = all[open.v] || all.at(-1), last = v === all.at(-1);
  const strip = s.shots.length > 1 ? `<ul class="strip" aria-label="Экраны">${s.shots.map((x, i) => thumb(x.versions.at(-1), { href: to.at(t, s, { shot: i }), name: x.name, on: i === n })).join('')}</ul>` : '';
  const others = all.map((x, i) => ({ x, i })).filter(({ x }) => x !== v).reverse();
  const older = others.map(({ x, i }) => thumb(x, { href: to.at(t, s, { shot: n, v: i }), name: when(x, all), note: x.notes.length ? count(x.notes.length, 'замечание', 'замечания', 'замечаний') : from(x) }));
  return {
    main: `${strip}<div class="stage"><figure>${picture(v, shot.name)}<figcaption><b>${esc(s.shots.length > 1 ? when(v, all) : [shot.name, date(v.date)].filter(Boolean).join(', '))}</b> ${esc([all.length > 1 && last && 'последняя версия', from(v)].filter(Boolean).join(', '))}</figcaption></figure>${older.length ? `<section class="older"><h2>${last ? 'Раньше' : 'Другие версии'}</h2><ul>${older.join('')}</ul></section>` : ''}</div>`,
    images: [...s.shots.map((x) => x.versions.at(-1)), ...all],
  };
}
