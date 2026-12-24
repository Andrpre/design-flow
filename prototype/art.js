// Рисунки для примеров. Всё SVG, внешних картинок нет.
const Art = (() => {
  let n = 0;
  const DISPLAY = "Unbounded, 'Arial Black', sans-serif";
  const SERIF = "'Playfair Display', Georgia, serif";
  const CAPS = "Oswald, 'Arial Narrow', sans-serif";
  const UI = 'Geologica, system-ui, sans-serif';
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
  const hero = (k) => kinds[k]('g' + (++n));

  // Экраны выбора мест, 390 × 700. Кресло 26 точек: об этом одно из замечаний.
  const TAKEN = new Set([3, 4, 13, 14, 15, 24, 25, 33, 41, 42, 43, 44, 52, 53]);
  function screen(state) {
    const top = `<rect width="390" height="700" fill="#fbf7f1"/>${t(24, 58, 'Зал 2', 30, UI, '#2d2233', 'font-weight="600"')}${t(24, 86, 'Сегодня, 19:40', 17, UI, '#6b5f70')}`;
    const curtain = '<path d="M50 132Q195 104 340 132" fill="none" stroke="#2d2233" stroke-width="5" stroke-linecap="round"/>';
    const seats = (fn) => Array.from({ length: 60 }, (_, i) => {
      const x = 22 + (i % 10) * 35, y = 176 + Math.floor(i / 10) * 42;
      return `<rect x="${x}" y="${y}" width="26" height="26" rx="8" fill="${fn(i)}"/>`;
    }).join('');
    const cta = (label, fill = '#2d2233', ink = '#fff') => `<rect x="24" y="606" width="342" height="60" rx="20" fill="${fill}"/>${t(195, 643, label, 19, UI, ink, 'text-anchor="middle" font-weight="600"')}`;
    if (state === 'wait') return top + curtain + seats(() => '#ece5dc') + '<rect x="24" y="478" width="200" height="22" rx="11" fill="#ece5dc"/><rect x="24" y="512" width="130" height="22" rx="11" fill="#ece5dc"/>' + cta('Загружаем зал…', '#ece5dc', '#6b5f70');
    if (state === 'full') return top + curtain + seats(() => '#ded5ca') + t(24, 498, 'Все места заняты', 24, UI, '#2d2233', 'font-weight="600"') + t(24, 530, 'Есть места на 22:10', 18, UI, '#6b5f70') + cta('Показать 22:10');
    const mine = [36, 37];
    return top + curtain + seats((i) => (mine.includes(i) ? '#ef6f4a' : TAKEN.has(i) ? '#ded5ca' : '#a99fe6')) + t(24, 498, 'Ряд 4, места 7 и 8', 24, UI, '#2d2233', 'font-weight="600"') + t(24, 530, 'Два билета', 18, UI, '#6b5f70') + cta('Оплатить 900\u00a0₽');
  }

  // Стакан попкорна в трёх манерах: из чего выбирают стиль знаков.
  function snack(style) {
    const cup = 'M62 92H138L126 172H74Z', puffs = [[72, 82, 16], [96, 68, 20], [122, 78, 18], [104, 86, 14]];
    if (style === 'line') return `<rect width="200" height="200" fill="#e9e5ff"/><g fill="#e9e5ff" stroke="#352a4d" stroke-width="6" stroke-linejoin="round">${puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}<path d="${cup}"/><path d="M87 94L92 170M113 94L108 170"/></g>`;
    if (style === 'solid') return `<rect width="200" height="200" fill="#ffa25e"/>${puffs.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff3dd"/>`).join('')}<path d="${cup}" fill="#352a4d"/><path d="M84 92h16v80H90ZM116 92h14l-10 80h-8Z" fill="#fff3dd"/>`;
    return `<rect width="200" height="200" fill="#352a4d"/><path d="M58 88L64 62L82 70L92 44L112 58L132 50L136 74L146 88Z" fill="#ffd98a"/><path d="M54 96L146 90L128 174L72 168Z" fill="#a9a2f5"/><path d="M80 94L98 93L98 171L86 170Z" fill="#352a4d"/>`;
  }

  // Баннер 728 × 180. Меняется только дата.
  const banner = (date) => `<rect width="728" height="180" fill="#0f4a4a"/><path d="M728 10L345 55V180H728Z" fill="#f7e8b9" opacity=".9"/>
    ${t(32, 82, 'Ночь', 50, CAPS, '#fff6d8', 'font-weight="700"')}${t(32, 140, 'короткого метра', 38, CAPS, '#fff6d8', 'font-weight="700"')}
    ${t(696, 128, date, 48, CAPS, '#0f4a4a', 'font-weight="700" text-anchor="end"')}`;

  // name: «набор:вариант». Размеры нужны странице, чтобы место под картинку было занято сразу.
  const SETS = {
    poster: [360, 480, hero], screen: [390, 700, screen], snack: [200, 200, snack], banner: [728, 180, banner],
  };
  return (name, label) => {
    const [set, variant] = name.split(':'), [w, h, fn] = SETS[set];
    return `<svg class="art" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">${fn(variant)}</svg>`;
  };
})();
