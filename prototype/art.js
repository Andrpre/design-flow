// Рисунки для примера: три направления и снимок макета. Всё — SVG, внешних картинок нет.
const Art = (() => {
  let n = 0;
  const DISPLAY = "Unbounded, 'Arial Black', sans-serif";
  const SERIF = "'Playfair Display', Georgia, serif";
  const CAPS = "Oswald, 'Arial Narrow', sans-serif";
  const UI = 'Onest, system-ui, sans-serif';
  const t = (x, y, s, size, font, fill, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" fill="${fill}" ${extra}>${s}</text>`;
  const logo = (fill) =>
    `<g fill="none" stroke="${fill}" stroke-width="2"><circle cx="31" cy="31" r="7"/><ellipse cx="31" cy="31" rx="14" ry="5" transform="rotate(-28 31 31)"/></g>` +
    t(52, 36, 'Орбита', 15, UI, fill, 'font-weight="600"');

  // «Билет»: предложение — это предмет, который хочется оторвать.
  function ticket() {
    const shape = 'M0 14a14 14 0 0 1 14-14H200a11 11 0 0 0 22 0H316a14 14 0 0 1 14 14V176a14 14 0 0 1-14 14H222a11 11 0 0 0-22 0H14a14 14 0 0 1-14-14Z';
    const bars = [0, 5, 8, 15, 19, 25, 28, 36, 41, 45, 52, 56, 63].map((x, i) => `<rect x="${x}" y="0" width="${i % 3 ? 2 : 4}" height="40"/>`).join('');
    return `<rect width="360" height="480" fill="#ec4a2e"/>
      <path d="M0 330Q180 270 360 340V480H0Z" fill="#d93c22"/>${logo('#fff4e2')}
      <g transform="translate(22 128) rotate(-7)">
        <path d="${shape}" fill="#a82a14" transform="translate(9 13)"/>
        <path d="${shape}" fill="#fff1d9"/>
        <path d="M211 20V172" stroke="#ec4a2e" stroke-width="2.5" stroke-dasharray="1 8" stroke-linecap="round"/>
        ${t(12, 128, '10', 108, DISPLAY, '#ec4a2e', 'font-weight="800" letter-spacing="-7"')}
        ${t(20, 165, 'фильмов на выбор', 17, UI, '#3a1710', 'font-weight="600"')}
        ${t(232, 50, '2 900 ₽', 20, UI, '#3a1710', 'font-weight="700"')}
        ${t(232, 72, 'абонемент', 14, UI, '#3a1710')}
        <g transform="translate(234 118)" fill="#3a1710">${bars}</g>
      </g>
      ${t(22, 408, 'Один билет', 33, DISPLAY, '#fff4e2', 'font-weight="800" letter-spacing="-1.5"')}
      ${t(22, 446, 'на всю зиму', 33, DISPLAY, '#fff4e2', 'font-weight="800" letter-spacing="-1.5"')}`;
  }

  // «Десять ночей»: абонемент — это череда вечеров, луна растёт от первого к десятому.
  function nights(id) {
    const moon = (cx, cy, r, k) => {
      const rx = Math.abs(1 - 2 * k) * r, sweep = k > 0.5 ? 1 : 0;
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#24255f"/>` +
        (k >= 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffd98a"/><g fill="#f0bd62"><circle cx="${cx - 7}" cy="${cy - 6}" r="5"/><circle cx="${cx + 8}" cy="${cy + 7}" r="7"/><circle cx="${cx + 7}" cy="${cy - 11}" r="3"/></g>`
          : `<path d="M${cx} ${cy - r}A${r} ${r} 0 0 1 ${cx} ${cy + r}A${rx} ${r} 0 0 ${sweep} ${cx} ${cy - r}Z" fill="#e9e4ff"/>`);
    };
    const moons = Array.from({ length: 10 }, (_, i) => {
      const last = i === 9, x = 44 + (i % 5) * 66, y = i < 5 ? 262 : 340;
      return moon(last ? 310 : x, last ? 340 : y, last ? 28 : 22, (i + 1) / 10);
    }).join('');
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#15163d"/><stop offset="1" stop-color="#4a3a8f"/></linearGradient></defs>
      <rect width="360" height="480" fill="url(#${id})"/>${logo('#f3efff')}
      ${t(24, 118, 'Десять', 60, SERIF, '#f3efff', 'font-weight="700" letter-spacing="-1"')}
      ${t(24, 178, 'ночей кино', 54, SERIF, '#f3efff', 'font-weight="700" letter-spacing="-1"')}
      ${moons}
      <path d="M0 432q50-22 96-10t104-6 160 8v56H0Z" fill="#100f30"/>
      ${t(24, 460, '10 фильмов · 2 900 ₽', 17, UI, '#ffd98a', 'font-weight="600"')}`;
  }

  // «Свет в зале»: секунда перед началом, когда гаснет свет.
  function beam(id) {
    const row = (y, r, gap, fill, shift) => Array.from({ length: 9 }, (_, i) => {
      const x = i * gap - shift;
      return `<path d="M${x} ${y + 70}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}h${gap - 2 * r - 7}a${r} ${r} 0 0 1 ${r} ${r}V${y + 70}Z" fill="${fill}"/>`;
    }).join('');
    const dust = [[210, 96], [246, 70], [168, 150], [262, 118], [196, 205], [120, 190], [226, 160], [286, 84]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * .7}" fill="#fff" opacity=".55"/>`).join('');
    return `<defs><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6d8"/><stop offset="1" stop-color="#5fb7a6" stop-opacity=".35"/></linearGradient></defs>
      <rect width="360" height="480" fill="#0c2b2c"/>
      <path d="M336 44L-20 176V372L346 54Z" fill="url(#${id})" opacity=".85"/>${dust}
      <rect x="326" y="34" width="34" height="28" rx="4" fill="#061718"/><circle cx="330" cy="48" r="9" fill="#fff6d8"/>
      ${logo('#e8fff6')}
      ${t(22, 226, 'СВЕТ', 78, CAPS, '#0c2b2c', 'font-weight="700"')}
      ${t(22, 298, 'ГАСНЕТ', 78, CAPS, '#fff6d8', 'font-weight="700"')}
      ${t(24, 334, '10 фильмов · 2 900 ₽', 18, UI, '#fff6d8', 'font-weight="600"')}
      ${row(372, 13, 54, '#10403f', 20)}${row(410, 16, 66, '#082021', 44)}`;
  }

  const kinds = { ticket, nights, beam };
  const tone = { ticket: '#ec4a2e', nights: '#4a3a8f', beam: '#0f5a55' };
  const hero = (k) => kinds[k]('g' + (++n));
  const svg = (inner, w, h, label, cls = '') =>
    `<svg class="${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;

  // Снимок страницы. fixed — какие замечания дизайнер уже исправил: рисунок действительно меняется.
  function page(k, fixed = {}, extra = {}) {
    const c = tone[k];
    const step = (x, num, a, b) => `<circle cx="${x + 13}" cy="528" r="13" fill="${c}"/>${t(x + 13, 533, num, 14, UI, '#fff', 'text-anchor="middle" font-weight="700"')}${t(x, 560, a, 13, UI, '#1d1d1b', 'font-weight="600"')}${t(x, 576, b, 13, UI, '#1d1d1b')}`;
    const xs = fixed.f4 ? [24, 136, 248] : [24, 116, 248];
    const bh = fixed.f3 ? 48 : 34;
    return `<rect width="360" height="760" fill="#fff"/><svg width="360" height="480" viewBox="0 0 360 480">${hero(k)}</svg>
      ${step(xs[0], 1, 'Купите', 'абонемент')}${step(xs[1], 2, 'Выберите', 'сеанс')}${step(xs[2], 3, 'Покажите', 'код')}
      ${t(24, 634, '2 900 ₽', extra.price ? 38 : 24, UI, '#1d1d1b', 'font-weight="700"')}
      ${fixed.f1 ? t(336, 628, 'до 31 января', 15, UI, c, 'text-anchor="end" font-weight="600"') : ''}
      <rect x="24" y="${676 - bh / 2}" width="312" height="${bh}" rx="8" fill="${c}"/>
      ${t(180, 681, 'Купить абонемент', 15, UI, '#fff', 'text-anchor="middle" font-weight="600"')}
      ${t(24, 725, 'Действует до 30 апреля. Один сеанс в день,', 13, UI, fixed.f2 ? '#5c5c58' : '#a3a3a0')}
      ${t(24, 743, 'кроме премьер и ночных показов.', 13, UI, fixed.f2 ? '#5c5c58' : '#a3a3a0')}`;
  }
  return {
    direction: (k, label) => svg(hero(k), 360, 480, label, 'art'),
    page: (k, fixed, extra, label) => svg(page(k, fixed, extra), 360, 760, label, 'art'),
  };
})();
