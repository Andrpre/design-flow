#!/usr/bin/env node
// Измерения по снимку и отсев недоказанных замечаний. Без зависимостей, Node.js 18.3+.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { parseArgs } from 'node:util';

const HELP = `Использование: node review.mjs <команда>

  info <файл> [--print 297x420]              размер, разрешение, цветовая модель; с --print точек на дюйм при печати в мм
  contrast <цвет> <цвет>                     контраст двух цветов вида #RRGGBB
  region <снимок.png> x,y,w,h                цвета в области и их контраст
  crop <снимок.png> x,y,w,h <куда.png>       вырезать фрагмент крупно
  diff <старый.png> <новый.png>              какие области изменились
  gate <findings.json> [ещё.json] [--brief F] [--brand F] [--out F]
                                             отсеять недоказанное, с --out дописать result.json
  answer <result.json> F2 fix|keep|later [--why Т]   ответ дизайнера
  fixed <result.json> F2 yes|no              итог повторной проверки
  settled <result.json>                      дизайнер ответил на вопросы о вкусе, убрать их

Области и места задаются в процентах от снимка.`;

const fail = (m) => { console.error(`Ошибка: ${m}`); process.exit(1); };
const { values: o, positionals: [cmd, ...args] } = (() => {
  try { return parseArgs({ allowPositionals: true, options: { brief: { type: 'string' }, brand: { type: 'string' }, out: { type: 'string' }, print: { type: 'string' }, why: { type: 'string' }, help: { type: 'boolean' } } }); } catch (e) { return fail(e.message); }
})();
const load = (f) => { if (!f) fail('укажите файл'); try { return fs.readFileSync(f); } catch { return fail(`не открывается ${f}`); } };
const num = (v) => String(v).replace('.', ',');

/* Цвет */
const rgb = (h) => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(h || ''); if (!m) return null; const s = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1]; return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const lum = (c) => c.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const down = (v) => Math.floor(v * 100 + 1e-9) / 100; // 4,499 не должно стать 4,5

/* PNG */
const isPng = (b) => b.length > 24 && b.readUInt32BE(0) === 0x89504e47;
function chunks(b) { const r = []; for (let p = 8; p + 12 <= b.length;) { const n = b.readUInt32BE(p); r.push([b.toString('latin1', p + 4, p + 8), b.subarray(p + 8, p + 8 + n)]); p += 12 + n; } return r; }
function decode(file) {
  const b = load(file);
  if (!isPng(b)) fail(`${path.basename(file)}: нужен PNG. Пересохраните снимок`);
  const cs = chunks(b), h = cs[0][1], w = h.readUInt32BE(0), H = h.readUInt32BE(4), depth = h[8], type = h[9];
  if (w * H > 120e6) fail('снимок слишком большой, уменьшите его');
  const n = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type];
  if (h[12] || !n || !(depth === 8 || depth === 16 || type === 3 || type === 0)) fail('такой PNG не поддерживается, пересохраните обычным');
  const get = (t) => cs.find((c) => c[0] === t)?.[1], pal = get('PLTE'), trns = get('tRNS');
  let raw; try { raw = zlib.inflateSync(Buffer.concat(cs.filter((c) => c[0] === 'IDAT').map((c) => c[1]))); } catch { fail('PNG повреждён'); }
  const bits = n * depth, bpp = Math.max(1, bits >> 3), line = Math.ceil((w * bits) / 8), px = Buffer.alloc(w * H * 3);
  if (raw.length < (line + 1) * H) fail('PNG повреждён');
  let prev = Buffer.alloc(line);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (line + 1)], cur = raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1));
    for (let i = 0; i < line; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, u = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = u; else if (f === 3) add = (a + u) >> 1;
      else if (f === 4) { const p = a + u - c, pa = Math.abs(p - a), pb = Math.abs(p - u), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
      cur[i] = (cur[i] + add) & 255;
    }
    prev = cur;
    for (let x = 0; x < w; x++) {
      let c, al = 255;
      if (depth < 8) {
        const v = (cur[(x * depth) >> 3] >> (8 - depth - ((x * depth) & 7))) & ((1 << depth) - 1);
        if (type === 3) { c = [...pal.subarray(v * 3, v * 3 + 3)]; al = trns?.[v] ?? 255; } else { const g = Math.round((v * 255) / ((1 << depth) - 1)); c = [g, g, g]; }
      } else {
        const s = depth / 8, at = (k) => cur[(x * n + k) * s];
        if (type === 3) { const v = at(0); c = [...pal.subarray(v * 3, v * 3 + 3)]; al = trns?.[v] ?? 255; }
        else if (n < 3) { c = [at(0), at(0), at(0)]; if (n === 2) al = at(1); }
        else { c = [at(0), at(1), at(2)]; if (n === 4) al = at(3); }
      }
      for (let k = 0; k < 3; k++) px[(y * w + x) * 3 + k] = al === 255 ? c[k] : Math.round((c[k] * al + 255 * (255 - al)) / 255);
    }
  }
  return { w, h: H, px };
}
function encode(w, h, px) {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const body = Buffer.concat([Buffer.from(t, 'latin1'), d]), len = Buffer.alloc(4), sum = Buffer.alloc(4); len.writeUInt32BE(d.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
function area(img, s) {
  const v = (s || '').split(',').map(Number);
  if (v.length !== 4 || v.some((n) => !Number.isFinite(n) || n < 0) || v[0] + v[2] > 100.01 || v[1] + v[3] > 100.01 || !v[2] || !v[3]) fail('область: x,y,ширина,высота в процентах, внутри снимка');
  const x = Math.min(img.w - 1, Math.floor((v[0] * img.w) / 100)), y = Math.min(img.h - 1, Math.floor((v[1] * img.h) / 100));
  return { x, y, w: Math.max(1, Math.min(img.w - x, Math.round((v[2] * img.w) / 100))), h: Math.max(1, Math.min(img.h - y, Math.round((v[3] * img.h) / 100))) };
}

/* Сведения о файле */
function unpack(b) { // сжатые части PDF: там лежат команды рисования и часть свойств
  const text = []; let size = 0;
  for (let p = b.indexOf('stream'); p >= 0 && size < 2e7; p = b.indexOf('stream', p + 6)) {
    if (b.toString('latin1', p - 3, p) === 'end') continue;
    const from = p + 6 + (b[p + 6] === 13 ? 2 : 1), to = b.indexOf('endstream', from); if (to < 0) break;
    try { const d = zlib.inflateSync(b.subarray(from, to), { finishFlush: zlib.constants.Z_SYNC_FLUSH, maxOutputLength: 5e6 }); size += d.length; text.push(d.toString('latin1')); } catch { /* картинка или другое сжатие */ }
  }
  return `\n${text.join('\n')}`;
}
function info(file) {
  const b = load(file), out = [`${path.basename(file)}: ${num((b.length / 1024).toFixed(0))} КБ`];
  const sheet = o.print && (/^(\d+(?:\.\d+)?)[xх×](\d+(?:\.\d+)?)$/i.exec(o.print) || fail('--print: ширина и высота в мм, например 297x420')).slice(1).map(Number);
  const printed = (w, h) => { if (sheet) out.push(`при печати ${sheet[0]} × ${sheet[1]} мм: ${Math.floor(Math.min(w / sheet[0], h / sheet[1]) * 25.4)} dpi`); };
  if (isPng(b)) {
    out.push(`PNG, ${b.readUInt32BE(16)} × ${b.readUInt32BE(20)} px, RGB или серый: CMYK в PNG не бывает`); printed(b.readUInt32BE(16), b.readUInt32BE(20));
    const p = chunks(b).find((c) => c[0] === 'pHYs')?.[1]; if (p?.[8] === 1) out.push(`разрешение ${Math.round(p.readUInt32BE(0) * 0.0254)} dpi`);
  } else if (b[0] === 0xff && b[1] === 0xd8) {
    for (let p = 2; p + 9 < b.length && b[p] === 0xff;) {
      const m = b[p + 1], n = b.readUInt16BE(p + 2);
      if (m === 0xe0 && b.toString('latin1', p + 4, p + 8) === 'JFIF' && b[p + 11]) out.push(`разрешение ${Math.round(b.readUInt16BE(p + 12) * (b[p + 11] === 2 ? 2.54 : 1))} dpi`);
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { out.push(`JPEG, ${b.readUInt16BE(p + 7)} × ${b.readUInt16BE(p + 5)} px, ${{ 1: 'серый', 3: 'RGB', 4: 'CMYK' }[b[p + 9]] || 'цветовая модель неизвестна'}`); printed(b.readUInt16BE(p + 7), b.readUInt16BE(p + 5)); break; }
      p += 2 + n;
    }
  } else if (b.toString('latin1', 0, 5) === '%PDF-') {
    const s = b.toString('latin1') + unpack(b), mm = (v) => num((v * 25.4 / 72).toFixed(1)), box = (k) => { const m = new RegExp(`/${k}\\s*\\[\\s*([-\\d.]+)\\s+([-\\d.]+)\\s+([-\\d.]+)\\s+([-\\d.]+)`).exec(s); return m && m.slice(1).map(Number); };
    const media = box('MediaBox'), trim = box('TrimBox'), bleed = box('BleedBox');
    out.push('PDF');
    if (media) out.push(`лист ${mm(media[2] - media[0])} × ${mm(media[3] - media[1])} мм`); else out.push('размер листа не прочитан: файл сжат, проверьте другим инструментом');
    if (trim) out.push(`обрезной формат ${mm(trim[2] - trim[0])} × ${mm(trim[3] - trim[1])} мм`);
    if (trim && bleed) out.push(`вылет слева ${mm(trim[0] - bleed[0])} мм, снизу ${mm(trim[1] - bleed[1])} мм`); else {
      const over = sheet && media ? [0, 1].map((i) => ((media[i + 2] - media[i]) * 25.4 / 72 - sheet[i]) / 2) : null;
      if (!over || trim) out.push('вылеты в файле не обозначены');
      else if (over.every((v) => v > 0.5)) out.push(`лист больше формата на ${num(Math.min(...over).toFixed(1))} мм с каждой стороны: похоже на вылеты, но линия реза в файле не обозначена`);
      else out.push('вылетов нет: лист не больше формата');
    }
    const n = '[-\\d.]+\\s+', has = (k, ops, icc) => new RegExp(`/Device${k}\\b|/N\\s+${icc}\\b[^>]*/Alternate|(?:^|\\s)${ops}(?=\\s)`).test(s);
    const found = [has('CMYK', `${n.repeat(4)}[kK]`, 4) && 'CMYK', has('RGB', `${n.repeat(3)}(?:rg|RG)`, 3) && 'RGB'].filter(Boolean);
    out.push(found.length ? `цвет внутри: ${found.join(' и ')}` : 'цвет внутри PDF прочитать не удалось');
  } else if (/<svg[\s>]/i.test(b.toString('utf8', 0, 4096))) {
    const tag = /<svg[^>]*>/i.exec(b.toString('utf8'))[0]; out.push(`SVG, viewBox ${/viewBox="([^"]+)"/i.exec(tag)?.[1] || 'не задан'}`);
  } else out.push('формат не распознан');
  return out.join('\n');
}

/* Отсев */
const UX = ['status', 'language', 'exit', 'consistency', 'prevention', 'recall', 'speed', 'focus', 'recovery', 'help', 'load'];
const FROM = ['designer', 'agent', 'generator'];

// Черновики независимых проверяющих складываются в один. Снимок — путь или { file, from, source }.
function merge(files, read) {
  const all = { images: {}, findings: [], questions: [], notSeen: [] };
  for (const file of files) {
    const d = read(file), base = path.dirname(path.resolve(file));
    if (!Array.isArray(d.findings)) fail(`${file}: нужен массив findings`);
    for (const [label, v] of Object.entries(d.images || {})) {
      const shot = typeof v === 'string' ? { file: v } : v || {};
      if (typeof shot.file !== 'string' || !fs.existsSync(path.resolve(base, shot.file))) fail(`снимок «${label}»: нет файла ${shot.file}`);
      const next = { from: 'designer', ...shot, file: path.resolve(base, shot.file) }, was = all.images[label];
      if (!FROM.includes(next.from) || (next.from === 'generator' && !next.source)) fail(`снимок «${label}»: from — ${FROM.join(' | ')}, для generator нужен source`);
      if (was && (was.file !== next.file || was.from !== next.from)) fail(`снимок «${label}» в черновиках разный`);
      all.images[label] = next;
    }
    all.findings.push(...d.findings); all.questions.push(...(d.questions || [])); all.notSeen.push(...(d.notSeen || []));
  }
  all.questions = [...new Set(all.questions)]; all.notSeen = [...new Set(all.notSeen)];
  return all;
}
function gate(files) {
  const read = (f) => { try { return JSON.parse(load(f).toString('utf8')); } catch (e) { return fail(`${f}: ${e.message}`); } };
  if (!files.length) fail('укажите файл');
  const d = merge(files, read), images = d.images;
  const reqs = o.brief ? new Set([...load(o.brief).toString('utf8').matchAll(/^- (R\d+):/gm)].map((m) => m[1])) : null;
  // Проверяются только действующие правила бренда: особенности и отменённое замечанием не бывают.
  const rules = o.brand ? new Set([...(/^## Правила[ \t]*\r?\n([\s\S]*?)(?=^##? |$(?![\s\S]))/m.exec(load(o.brand).toString('utf8'))?.[1] || '').matchAll(/^- (B\d+):/gm)].map((m) => m[1])) : null;
  const old = o.out && fs.existsSync(o.out) ? read(o.out) : null;
  const before = (old?.blocks || []).filter((b) => b.type === 'findings').flatMap((b) => b.items.map((i) => ({ ...i, image: b.image?.label })));
  const text = (v) => typeof v === 'string' && v.trim() !== '', pct = (v) => typeof v === 'number' && v >= 0 && v <= 100;

  const reject = (f, seen) => {
    if (!f || typeof f !== 'object') return 'это не замечание';
    if (!text(f.title) || !text(f.text) || !text(f.fix)) return 'нужны title, text и fix';
    if (!Object.hasOwn(images, f.image)) return `неизвестный снимок «${f.image}»`;
    if (!pct(f.x) || !pct(f.y)) return 'не указано место';
    if (!['brief', 'rules', 'access', 'craft', 'ux', 'file'].includes(f.axis)) return 'неизвестная ось';
    if (!['major', 'minor'].includes(f.weight)) return 'неизвестная важность';
    if (f.axis === 'ux' && !UX.includes(f.rule)) return `не назван принцип удобства (rule: ${UX.join(' | ')})`;
    if (f.axis === 'ux' && !text(f.step)) return 'не сказано, на каком шаге человек споткнётся (step)';
    if (f.axis === 'file' && !text(f.layer)) return 'не назван слой (layer)';
    if (f.axis === 'rules' && rules && !rules.has(f.req)) return text(f.req) ? `у бренда нет действующего правила ${f.req}` : 'не указано правило бренда (req: B1)';
    if (f.axis === 'brief' && f.basis !== 'brief') return 'замечание по брифу без номера требования';
    if (f.basis === 'brief') { if (!text(f.req)) return 'не указано требование'; if (!reqs) return 'сверка с брифом, а бриф не передан (--brief)'; if (!reqs.has(f.req)) return `в брифе нет ${f.req}`; }
    else if (f.basis === 'measured') {
      const m = f.measure;
      if (!m || typeof m.value !== 'number' || typeof m.need !== 'number') return 'нет измерения';
      if (m.type === 'contrast') {
        const a = rgb(m.fg), b = rgb(m.bg); if (!a || !b) return 'для контраста нужны цвета fg и bg';
        const real = ratio(a, b); if (Math.abs(real - m.value) > 0.15) return `контраст ${num(down(real))}, а не ${num(m.value)}`;
        if (real >= m.need) return `контраст ${num(down(real))} достаточен`;
      } else if (m.type !== 'size' || !text(m.unit)) return 'измерение бывает contrast или size (с unit)';
      else if (m.value >= m.need) return `размер ${num(m.value)} не меньше нужного ${num(m.need)}`;
    } else if (f.basis === 'seen') { if (/контраст\S*\D{0,12}\d|\d\s*(px|pt|dpi|пикс|точ|мм)/i.test(`${f.title} ${f.text}`)) return 'в тексте число, а измерения нет'; }
    else return 'неизвестное основание';
    const near = (g) => g.image === f.image && g.axis === f.axis && Math.hypot(g.x - f.x, g.y - f.y) < 4;
    // Та же беда: то же требование, то же измерение или тот же заголовок. Просто соседнее место не в счёт.
    const same = (g) => near(g) && g.fixed !== true && (g.title.trim().toLowerCase() === f.title.trim().toLowerCase()
      || (g.basis === f.basis && (f.basis === 'brief' || (f.axis === 'rules' && f.req) ? g.req === f.req : f.axis === 'ux' ? g.rule === f.rule : f.axis === 'file' ? g.layer === f.layer : f.basis === 'measured' && g.measure?.type === f.measure.type)));
    const known = before.find(same);
    if (known?.answer === 'keep') return `дизайнер уже ответил: так задумано (${known.id})`;
    if (known) return `уже записано как ${known.id}`;
    if (seen.some(same)) return 'повтор';
    return null;
  };

  const kept = [], dropped = [];
  for (const f of d.findings) { const why = reject(f, kept); if (why) dropped.push([f, why]); else kept.push(f); }
  kept.sort((a, b) => (a.weight === 'minor') - (b.weight === 'minor'));
  let n = Math.max(0, ...before.map((f) => +(/^F(\d+)$/.exec(f.id)?.[1] || 0)));
  kept.forEach((f) => { f.id = `F${++n}`; });
  console.log(`Осталось: ${kept.length}`); kept.forEach((f) => console.log(`  ${f.id} ${f.weight === 'major' ? 'важно' : 'мелочь'}: ${f.title}`));
  console.log(`Отброшено: ${dropped.length}`); dropped.forEach(([f, why]) => console.log(`  ${f?.title || 'без названия'}: ${why}`));
  if (!o.out) return;

  const dir = path.dirname(path.resolve(o.out)), blocks = old?.blocks ? [...old.blocks] : [];
  for (const [label, src] of Object.entries(images)) {
    const items = kept.filter((f) => f.image === label).map(({ image, ...f }) => f); if (!items.length) continue;
    const rel = path.relative(dir, src.file).split(path.sep).join('/');
    const same = blocks.find((b) => b.type === 'findings' && b.image?.file === rel);
    if (same) same.items.push(...items); else blocks.push({ type: 'findings', image: { file: rel, label, from: src.from, ...(src.source && { source: src.source }) }, items });
  }
  // Вопросы копятся, пока дизайнер не ответил; «не проверено» относится к последней проверке.
  const asked = blocks.filter((b) => b.type === 'list' && b.title === 'Решать дизайнеру').flatMap((b) => b.items.map((i) => i.title));
  const lists = [['Решать дизайнеру', [...new Set([...asked, ...(d.questions || [])])]], ['Не проверено', d.notSeen]].filter(([, l]) => Array.isArray(l) && l.length);
  const rest = blocks.filter((b) => b.type !== 'list');
  if (!rest.length) rest.push({ type: 'list', items: [{ title: 'Замечаний нет', text: `Проверено: ${Object.keys(images).join(', ')}` }] });
  for (const [title, l] of lists) rest.push({ type: 'list', title, items: l.map((q) => ({ title: String(q) })) });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${o.out}.tmp`, JSON.stringify({ title: old?.title || 'Проверка макета', blocks: rest }, null, 2) + '\n'); fs.renameSync(`${o.out}.tmp`, o.out);
  console.log(`Записано: ${o.out}`);
}

function mark(change) {
  let d; try { d = JSON.parse(load(args[0]).toString('utf8')); } catch (e) { fail(`${args[0]}: ${e.message}`); }
  const f = (d.blocks || []).filter((b) => b.type === 'findings').flatMap((b) => b.items).find((i) => i.id === args[1]) || fail(`нет замечания ${args[1]}`);
  change(f); fs.writeFileSync(`${args[0]}.tmp`, JSON.stringify(d, null, 2) + '\n'); fs.renameSync(`${args[0]}.tmp`, args[0]); console.log(`${f.id}: ${f.title}. Записано.`);
}

const COMMANDS = {
  info: () => console.log(info(args[0])),
  contrast() { const [a, b] = args.map(rgb); if (!a || !b) fail('нужны два цвета вида #RRGGBB'); console.log(`${num(down(ratio(a, b)))} : 1`); },
  region() {
    const img = decode(args[0]), r = area(img, args[1]), count = new Map();
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const i = (y * img.w + x) * 3, k = (img.px[i] << 16) | (img.px[i + 1] << 8) | img.px[i + 2]; count.set(k, (count.get(k) || 0) + 1); }
    const all = [...count].sort((a, b) => b[1] - a[1]).map(([k, c]) => [[k >> 16, (k >> 8) & 255, k & 255], c / (r.w * r.h)]);
    const [bg, share] = all[0], [fg, part] = all.filter(([, c]) => c >= 0.004).sort((a, b) => ratio(b[0], bg) - ratio(a[0], bg))[0];
    if (hex(fg) === hex(bg)) return console.log(`Один цвет ${hex(bg)}: текста в области не видно. Возьмите область теснее.`);
    console.log(`фон ${hex(bg)}, текст ${hex(fg)}, контраст по снимку ${num(down(ratio(fg, bg)))} : 1\nобласть ${r.w} × ${r.h} px`);
    const big = all.filter(([, c]) => c >= 0.02);
    if (share < 0.4 || big.length > 2 || (all[1][1] > part * 1.5 && all[1][1] >= 0.02)) console.log(`Внимание: фон неоднородный, за текст мог попасть рисунок. Основные цвета: ${big.slice(0, 5).map(([c]) => hex(c)).join(', ')}. Посмотрите фрагмент и посчитайте через contrast.`);
  },
  crop() {
    const img = decode(args[0]), r = area(img, args[1]); if (!args[2]) fail('укажите, куда сохранить');
    if (path.resolve(args[2]) === path.resolve(args[0])) fail('нельзя перезаписать сам снимок');
    const k = Math.max(1, Math.min(6, Math.floor(900 / Math.max(r.w, r.h)))), w = r.w * k, h = r.h * k, px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((r.y + Math.floor(y / k)) * img.w + r.x + Math.floor(x / k)) * 3; img.px.copy(px, (y * w + x) * 3, i, i + 3); }
    fs.writeFileSync(args[2], encode(w, h, px)); console.log(`${args[2]}: ${w} × ${h}, увеличено в ${k}`);
  },
  diff() {
    const a = decode(args[0]), b = decode(args[1]);
    if (a.w !== b.w || a.h !== b.h) return console.log(`Размер снимков разный: ${a.w} × ${a.h} и ${b.w} × ${b.h}. Сравните глазами, по частям.`);
    const N = 50, on = new Set();
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const i = (y * a.w + x) * 3; if (Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) > 48) on.add(Math.floor((y * N) / a.h) * N + Math.floor((x * N) / a.w)); }
    if (!on.size) return console.log('Снимки одинаковые.');
    const boxes = [];
    while (on.size) {
      const q = [on.values().next().value]; on.delete(q[0]); let [x0, y0, x1, y1] = [N, N, 0, 0];
      while (q.length) { const c = q.pop(), x = c % N, y = Math.floor(c / N); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const k = (y + dy) * N + x + dx; if (x + dx >= 0 && x + dx < N && on.delete(k)) q.push(k); } }
      boxes.push([x0, y0, x1 - x0 + 1, y1 - y0 + 1].map((v) => v * 2));
    }
    boxes.sort((p, q) => p[1] - q[1] || p[0] - q[0]);
    console.log(`Изменилось областей: ${boxes.length}. Каждую вырежьте через crop из обоих снимков.\n${boxes.map((v) => `  ${v.join(',')}`).join('\n')}`);
  },
  gate: () => gate(args),
  answer() { if (!['fix', 'keep', 'later'].includes(args[2])) fail('ответ: fix, keep или later'); if (args[2] === 'later' && !o.why) fail('later: укажите в --why, до чего отложено'); mark((f) => { f.answer = args[2]; if (o.why) f.why = o.why; else delete f.why; }); },
  fixed() { if (!['yes', 'no'].includes(args[2])) fail('укажите yes или no'); mark((f) => { f.fixed = args[2] === 'yes'; }); },
  settled() {
    let d; try { d = JSON.parse(load(args[0]).toString('utf8')); } catch (e) { fail(`${args[0]}: ${e.message}`); }
    d.blocks = (d.blocks || []).filter((b) => !(b.type === 'list' && b.title === 'Решать дизайнеру'));
    if (!d.blocks.length) d.blocks.push({ type: 'list', items: [{ title: 'Замечаний нет' }] });
    fs.writeFileSync(`${args[0]}.tmp`, JSON.stringify(d, null, 2) + '\n'); fs.renameSync(`${args[0]}.tmp`, args[0]); console.log('Вопросы о вкусе закрыты.');
  },
};
if (!cmd || o.help) console.log(HELP); else if (Object.hasOwn(COMMANDS, cmd)) COMMANDS[cmd](); else fail(`нет команды ${cmd}\n\n${HELP}`);
