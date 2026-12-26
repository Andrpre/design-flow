// Чтение рабочей папки в данные для доски. Тексты отдаём как записаны в файлах. Любая поломка — это сообщение на доске, а не падение.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ID = /^[a-z0-9][a-z0-9-]*$/;
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v.filter(obj) : []);
export const json = (f) => { const v = JSON.parse(fs.readFileSync(f, 'utf8')); if (!obj(v)) throw new Error('ожидается объект'); return v; };
const text = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };

export function realInside(dir, f) { // настоящий путь файла внутри папки или null
  try { const r = fs.realpathSync(path.resolve(dir, f)), d = fs.realpathSync(dir); return r.startsWith(d + path.sep) && fs.statSync(r).isFile() ? r : null; } catch { return null; }
}
/** Файл задачи или бренда: адрес для браузера, настоящий путь и дата. home — папка, из которой файл нельзя вынести. */
function file(home, f, base = home.dir) {
  if (typeof f !== 'string' || !f) return null;
  const rel = path.relative(home.dir, path.resolve(base, f)), real = realInside(home.dir, rel);
  if (!real || rel.split(path.sep).some((p) => p.startsWith('.'))) return null;
  const s = fs.statSync(real); // метка версии: заменили файл — браузер возьмёт новый
  return { real, date: s.mtime.toISOString(), url: `${home.url}/${rel.split(path.sep).map(encodeURIComponent).join('/')}?v=${Math.round(s.mtimeMs)}-${s.size}` };
}

const hashes = new Map(); // одна и та же картинка лежит в папках разных этапов: узнаём её по содержимому
function hash(f) {
  if (!f) return null;
  if (!hashes.has(f.url)) hashes.set(f.url, crypto.createHash('sha1').update(fs.readFileSync(f.real)).digest('hex').slice(0, 12));
  return hashes.get(f.url);
}

/** Разделы файла по порядку: [{ title, items }]. Подраздел ### становится отдельным разделом. */
export function sections(source) {
  const out = []; let name = '', glue = false;
  for (const raw of source.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const line = raw.trim(), h1 = /^#\s+(.+)$/.exec(line), h = /^#{2,3}\s+(.+)$/.exec(line), item = /^[-*]\s+(.*)$/.exec(line);
    if (h1) name ||= h1[1]; else if (h) out.push({ title: h[1], items: [] });
    else if (line && out.length) { const to = out.at(-1).items; if (glue && !item && to.length) to[to.length - 1] += ` ${line}`; else to.push(item ? item[1] : line); }
    glue = Boolean(line) && !h1 && !h;
  }
  return { name, sections: out.filter((s) => s.items.length) };
}

function request(dir) { // слова дизайнера из context/request.md: первая цитата, а если её нет — начало файла
  const lines = (text(path.join(dir, 'context', 'request.md')) ?? '').split(/\r?\n/).map((l) => l.trim()), take = (ok) => { const a = lines.findIndex(ok); if (a < 0) return []; const n = lines.slice(a).findIndex((l) => !ok(l)); return lines.slice(a, n < 0 ? undefined : a + n); };
  const said = take((l) => l.startsWith('>'));
  return (said.length ? said : take((l) => l && !l.startsWith('#'))).map((l) => l.replace(/^>\s?/, '')).filter(Boolean);
}

const PICTURE = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
function brand(root, id) {
  const dir = path.join(root, 'brands', id), home = { dir, url: `/brands/${id}` }, source = text(path.join(dir, 'brand.md'));
  if (source === null) return { id, name: id, sections: [], files: [], logo: null, missing: true };
  let names = []; try { names = fs.readdirSync(path.join(dir, 'files')).sort((a, b) => a.localeCompare(b, 'ru')); } catch { /* файлов нет */ }
  const files = names.map((n) => ({ title: n, url: file(home, `files/${n}`)?.url })).filter((f) => f.url);
  const { name, sections: all } = sections(source);
  return { id, name: name || id, sections: all, files, logo: files.find((f) => PICTURE.test(f.title) && /logo|логотип/i.test(f.title))?.url || null };
}

function result(home, stage) {
  const base = path.join(home.dir, 'stages', stage), at = path.join(base, 'result.json');
  if (!ID.test(stage) || !fs.existsSync(at)) return {};
  let r; try { r = json(at); } catch (e) { return { error: e.message }; }
  const image = (i) => { if (!obj(i)) return undefined; const f = file(home, i.file, base); return { ...i, from: i.from || 'designer', url: f?.url || null, date: f?.date || null, hash: hash(f) }; };
  const letter = (b) => { const f = file(home, b.letter, base); return f && { url: f.url, date: f.date, text: /\.(md|txt)$/i.test(f.real) ? text(f.real) : null }; };
  return { blocks: list(r.blocks).map((b) => ({
    ...b, letter: letter(b), image: image(b.image),
    items: list(b.items).map((i) => (['gallery', 'compare'].includes(b.type) ? image(i) : b.type === 'directions' ? { ...i, image: image(i.image) } : b.type === 'files' ? { ...i, url: file(home, i.file)?.url || null } : i)),
  })) };
}

function task(root, id) {
  const dir = path.join(root, 'tasks', id), home = { dir, url: `/files/${id}` };
  let t; try { t = json(path.join(dir, 'task.json')); } catch (e) { return { id, error: `task.json: ${e.code === 'ENOENT' ? 'файла нет' : e.message}` }; }
  if (t.format !== 1) return { id, title: t.title, error: `Формат ${t.format} новее, чем эта доска. Обновите скилл design-ui.` };
  const route = list(t.route?.stages).map((s) => ({ id: String(s.id), name: s.name || String(s.id), status: s.status }));
  const loose = folders(path.join(dir, 'stages')).filter((n) => !route.some((s) => s.id === n)).map((n) => ({ id: n, name: n, status: null })); // этап убрали из маршрута, а результат остался
  const asked = file(home, 'context/request.md');
  return {
    id, title: t.title, kind: t.kind, brand: typeof t.brand === 'string' && ID.test(t.brand) ? t.brand : null, closedAt: t.closedAt || null, archivedAt: t.archivedAt || null, updatedAt: t.updatedAt || '',
    stages: [...route, ...loose].map((s) => ({ ...s, ...result(home, s.id) })),
    brief: sections(text(path.join(dir, 'brief.md')) ?? '').sections, request: asked && { url: asked.url, date: asked.date, lines: request(dir) },
    questions: list(t.questions), decisions: list(t.decisions),
    sources: list(t.sources).map((s) => { const f = file(home, s.file); return { ...s, url: f?.url || null, date: f?.date || null }; }),
  };
}

const folders = (dir) => { try { return fs.readdirSync(dir).filter((n) => ID.test(n) && fs.statSync(path.join(dir, n)).isDirectory()); } catch { return []; } };
export function board(root) {
  const rank = (t) => (t.closedAt ? 1 : 0);
  const tasks = folders(path.join(root, 'tasks')).map((id) => { try { return task(root, id); } catch (e) { return { id, error: e.message }; } });
  const brands = [...new Set([...folders(path.join(root, 'brands')), ...tasks.map((t) => t.brand).filter(Boolean)])].map((id) => brand(root, id));
  return {
    tasks: tasks.sort((a, b) => rank(a) - rank(b) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || a.id.localeCompare(b.id)),
    brands: brands.sort((a, b) => a.name.localeCompare(b.name, 'ru')),
  };
}
