// Рисунки для примеров. Всё SVG, внешних картинок нет.
const Art = (() => {
  let n = 0;
  const HAND = 'Caveat, cursive';
  const CAPS = "Oswald, 'Arial Narrow', sans-serif";
  const UI = 'Geologica, system-ui, sans-serif';
  const t = (x, y, s, size, font, fill, extra = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" font-family="${font}" fill="${fill}" ${extra}>${s}</text>`;
  // Эскизы карандашом: нарочно грубые, чтобы их не приняли за готовый макет.
  const sketch = (k) => {
    const id = 's' + (++n), w = (x, y, s, size, extra = '') => t(x, y, s, size, HAND, '#3b3644', `stroke="none" font-weight="700" ${extra}`);
    const scribble = (x, y, len) => `<path d="M${x} ${y}q8-7 15 0t15 0 15 0 15 0${len > 60 ? ' 15 0 15 0' : ''}"/>`;
    const kinds = {
      ticket: `<g transform="rotate(-8 150 140)"><path d="M34 84H186q9 13 18 0H268V198H204q-9-13-18 0H34Z"/><path d="M195 98V186" stroke-dasharray="4 8"/>${w(48, 178, '10', 112)}${scribble(214, 116, 40)}<path d="M216 140v36m7-36v36m9-36v36m5-36v36m10-36v36"/></g>${w(40, 262, 'один билет на всю зиму', 28)}`,
      nights: `${w(34, 62, 'десять ночей', 42)}${Array.from({ length: 10 }, (_, i) => { const x = 50 + (i % 5) * 50, y = i < 5 ? 120 : 184, d = 18 - i * 3.6; return `<circle cx="${x}" cy="${y}" r="18"/>` + (i < 9 ? `<path d="M${x} ${y - 18}Q${x + d * 1.6} ${y} ${x} ${y + 18}"/><path d="M${x - 15} ${y - 6}l${12 + d / 3} -7M${x - 17} ${y + 2}l${15 + d / 3} -9M${x - 14} ${y + 10}l${12 + d / 3} -8" stroke-width="1.5"/>` : `<path d="M${x} ${y - 26}v-7M${x + 25} ${y}h7M${x} ${y + 26}v7M${x + 18} ${y - 18}l5-5M${x + 18} ${y + 18}l5 5"/>`); }).join('')}${scribble(36, 250, 90)}${w(150, 260, 'цена тут?', 27)}`,
      beam: `<path d="M262 38L24 112M262 50L34 208"/><rect x="258" y="30" width="28" height="24"/><path d="M200 62l-12 20M160 76l-16 34M120 90l-20 44M84 104l-22 50" stroke-width="1.5"/>${w(66, 160, 'свет гаснет', 44)}<path d="M20 262v-26q0-12 12-12h22q12 0 12 12v26M76 262v-26q0-12 12-12h22q12 0 12 12v26M132 262v-26q0-12 12-12h22q12 0 12 12v26M188 262v-26q0-12 12-12h22q12 0 12 12v26M244 262v-26q0-12 12-12h18"/>`,
    };
    return `<defs><filter id="${id}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter></defs>
      <rect width="300" height="290" fill="#f3ecdd"/><g filter="url(#${id})" fill="none" stroke="#3b3644" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${kinds[k]}</g>`;
  };

  // Референсы: чужие вещи, по которым сверяют настроение.
  const ref = (k) => ({
    tram: '<rect width="100" height="100" fill="#b9c4b0"/><g transform="rotate(12 50 50)"><rect x="28" y="12" width="44" height="76" fill="#f0e6cd"/><path d="M34 26h32M34 34h22" stroke="#7a4a3a" stroke-width="3"/><path d="M36 50h28v22H36z" fill="#b5523b"/><path d="M28 80h44" stroke="#7a4a3a" stroke-dasharray="2 3"/></g>',
    poster: '<rect width="100" height="100" fill="#e2542f"/><circle cx="62" cy="40" r="26" fill="#f6e3bd"/><path d="M0 74L100 58V100H0Z" fill="#26333f"/>',
    moon: '<rect width="100" height="100" fill="#15182c"/><circle cx="50" cy="50" r="30" fill="#d9d3c4"/><g fill="#b7b09f"><circle cx="40" cy="42" r="7"/><circle cx="60" cy="58" r="9"/><circle cx="58" cy="36" r="4"/></g>',
    calendar: `<rect width="100" height="100" fill="#efe7da"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${20 + (i % 4) * 20}" cy="${26 + Math.floor(i / 4) * 24}" r="7" fill="${i % 5 ? '#8a7f9c' : '#e09a4a'}"/>`).join('')}`,
    hall: '<rect width="100" height="100" fill="#1b2426"/><path d="M18 16H82V46H18Z" fill="#dfe8df"/><path d="M0 100V78q12-12 25 0 12-12 25 0 12-12 25 0 12-12 25 0v22Z" fill="#6b2430"/>',
    dust: '<rect width="100" height="100" fill="#2a2320"/><path d="M100 0L0 40V92L100 12Z" fill="#e8c98a" opacity=".6"/><g fill="#fff"><circle cx="40" cy="44" r="1.6"/><circle cx="60" cy="32" r="2"/><circle cx="28" cy="60" r="1.4"/><circle cx="74" cy="24" r="1.5"/></g>',
  }[k]);

  // Серые схемы экрана: видно устройство, стиля нет намеренно.
  const wire = (k) => {
    const box = (x, y, w, h, f = '#d5d3da', r = 7) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
    const dots = (y0, rn, cn, s, g, x0) => Array.from({ length: rn * cn }, (_, i) => box(x0 + (i % cn) * g, y0 + Math.floor(i / cn) * g, s, s, i % 7 === 3 ? '#e9e8ec' : '#b9b6c1', 4)).join('');
    const kinds = {
      map: dots(74, 6, 8, 13, 18, 80) + box(76, 198, 148, 12) + box(76, 218, 80, 10),
      rows: [0, 1, 2, 3, 4].map((i) => box(76, 70 + i * 32, 148, 25) + box(192, 77 + i * 32, 24, 11, '#a3a0ad', 5)).join(''),
      pick: box(76, 70, 148, 84, '#b9b6c1', 12) + box(88, 84, 84, 13, '#f7f6f9') + box(88, 104, 56, 10, '#d5d3da') + box(76, 164, 70, 66, '#d5d3da', 12) + box(154, 164, 70, 66, '#d5d3da', 12),
    };
    return `<rect width="300" height="290" fill="#eceaf0"/>${box(62, 14, 176, 300, '#fbfafc', 22)}${box(76, 34, 90, 15, '#8f8b9b')}${kinds[k]}${box(76, 244, 148, 28, '#8f8b9b', 10)}`;
  };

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
    sketch: [300, 290, sketch], ref: [100, 100, ref], wire: [300, 290, wire], screen: [390, 700, screen], snack: [200, 200, snack], banner: [728, 180, banner],
  };
  return (name, label) => {
    const [set, variant] = name.split(':'), [w, h, fn] = SETS[set];
    return `<svg class="art" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">${fn(variant)}</svg>`;
  };
})();
