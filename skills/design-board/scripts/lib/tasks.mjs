// Чтение рабочей папки в данные для доски. Любая поломка — это сообщение на доске, а не падение.
import fs from 'node:fs';
import path from 'node:path';

export const ID = /^[a-z0-9][a-z0-9-]*$/;
const obj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v.filter(obj) : []);
export const json = (f) => { const v = JSON.parse(fs.readFileSync(f, 'utf8')); if (!obj(v)) throw new Error('ожидается объект'); return v; };

export function realInside(dir, f) { // настоящий путь файла внутри папки задачи или null
  try { const r = fs.realpathSync(path.resolve(dir, f)), d = fs.realpathSync(dir); return r.startsWith(d + path.sep) && fs.statSync(r).isFile() ? r : null; } catch { return null; }
}
function fileUrl(id, dir, f, base = dir) {
  if (typeof f !== 'string' || !f) return null;
  const rel = path.relative(dir, path.resolve(base, f)), real = realInside(dir, rel);
  if (!real || rel.split(path.sep).some((p) => p.startsWith('.'))) return null;
  const s = fs.statSync(real); // метка версии: заменили файл — браузер возьмёт новый
  return `/files/${id}/${rel.split(path.sep).map(encodeURIComponent).join('/')}?v=${Math.round(s.mtimeMs)}-${s.size}`;
}

function brief(dir) {
  let text; try { text = fs.readFileSync(path.join(dir, 'brief.md'), 'utf8'); } catch { return null; }
  const p = {}; let h2 = '', h3 = '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(), a = /^##\s+(.+)$/.exec(line), b = /^###\s+(.+)$/.exec(line);
    if (a) { h2 = a[1]; h3 = ''; } else if (b) h3 = b[1]; else if (line && h2) (p[h3 ? `${h2}/${h3}` : h2] ||= []).push(line);
  }
  const items = (k) => (p[k] || []).map((l) => l.replace(/^[-*]\s+/, ''));
  return {
    goal: (p['Цель'] || []).join(' '), idea: items('Замысел'), scene: items('Ситуация'), verify: items('Проверить'), success: items('Как поймём, что получилось'), deal: items('Договорённости'), yes: items('Вкус/Так'), no: items('Вкус/Не так'), limits: items('Границы'),
    reqs: items('Требования').map((l, i) => { const m = /^(R\d+):\s*(.*)$/.exec(l), t = m ? m[2] : l; return { id: m ? m[1] : String(i + 1), text: t.replace(/\s*\(предположение\)\.?$/i, ''), guess: /\(предположение\)\.?$/i.test(t) }; }),
  };
}

function brand(root, id) { // память бренда по разделам, как записана в brand.md
  if (typeof id !== 'string' || !id) return null;
  let text; try { if (!ID.test(id)) throw new Error(); text = fs.readFileSync(path.join(root, 'brands', id, 'brand.md'), 'utf8'); } catch { return { id, name: id, sections: [], missing: true }; }
  const sections = []; let name = id;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim(), h1 = /^#\s+(.+)$/.exec(line), h2 = /^##\s+(.+)$/.exec(line);
    if (h1) name = h1[1]; else if (h2) sections.push({ title: h2[1], items: [] });
    else if (line && !line.startsWith('<!--')) sections.at(-1)?.items.push(line.replace(/^###\s+(.+)$/, '$1:').replace(/^[-*]\s+/, ''));
  }
  return { id, name, sections: sections.filter((s) => s.items.length) };
}

function result(id, dir, stage) {
  const base = path.join(dir, 'stages', stage), file = path.join(base, 'result.json');
  if (!ID.test(stage) || !fs.existsSync(file)) return {};
  let r; try { r = json(file); } catch (e) { return { error: e.message }; }
  const image = (i) => (obj(i) ? { ...i, from: i.from || 'designer', url: fileUrl(id, dir, i.file, base) } : undefined);
  const blocks = list(r.blocks).map((b) => ({
    ...b, letterUrl: fileUrl(id, dir, b.letter, base), image: image(b.image),
    items: list(b.items).map((i) => (['gallery', 'compare'].includes(b.type) ? image(i) : b.type === 'files' ? { ...i, url: fileUrl(id, dir, i.file) } : i)),
  }));
  return { result: { title: r.title, blocks } };
}

function task(root, id, brandOf) {
  const dir = path.join(root, 'tasks', id);
  let t; try { t = json(path.join(dir, 'task.json')); } catch (e) { return { id, error: `task.json: ${e.code === 'ENOENT' ? 'файла нет' : e.message}` }; }
  if (t.format !== 1) return { id, title: t.title, error: `Формат ${t.format} новее, чем эта доска. Обновите скилл design-board.` };
  const stages = list(t.route?.stages).map((s) => ({ id: String(s.id), name: s.name || s.id, status: s.status, ...result(id, dir, String(s.id)) }));
  // Обложка: последняя работа дизайнера или агента, не референс.
  const shots = stages.flatMap((s) => (s.result?.blocks || []).flatMap((b) => [b.image, ...b.items.filter((i) => i.url && i.from)])).filter((i) => i?.url && i.from !== 'reference');
  return {
    id, title: t.title, kind: t.kind, turn: obj(t.turn) ? t.turn : null, approved: t.route?.approved === true, closedAt: t.closedAt || null, archivedAt: t.archivedAt || null, brand: brandOf(t.brand), updatedAt: t.updatedAt || '',
    cover: shots.at(-1)?.url || null, stages, brief: brief(dir), questions: list(t.questions), decisions: list(t.decisions),
    sources: list(t.sources).map((s) => ({ ...s, url: fileUrl(id, dir, s.file) })),
  };
}
export function board(root) {
  let ids = []; try { ids = fs.readdirSync(path.join(root, 'tasks')).filter((n) => ID.test(n) && fs.statSync(path.join(root, 'tasks', n)).isDirectory()); } catch { /* задач ещё нет */ }
  const rank = (t) => (t.archivedAt ? 4 : t.closedAt ? 3 : t.turn?.who === 'designer' ? 0 : t.error ? 1 : 2);
  const known = new Map(), brandOf = (id) => { if (!known.has(id)) known.set(id, brand(root, id)); return known.get(id); };
  const tasks = ids.map((id) => { try { return task(root, id, brandOf); } catch (e) { return { id, error: e.message }; } });
  return { tasks: tasks.sort((a, b) => rank(a) - rank(b) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')) || a.id.localeCompare(b.id)) };
}
