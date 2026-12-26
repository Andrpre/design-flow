// Списки и готовые файлы.
import { box, iconOf, item, pair, row } from '../parts.mjs';

const file = (f) => item({ name: iconOf(f.file), title: f.title, href: f.url, note: f.text, meta: !f.url ? 'файла нет' : f.ok ? '' : 'не проверен' });
export default function rest({ s }) {
  if (!s.lists.length && !s.files.length) return null;
  return { main: `${s.files.length ? `<div class="files">${box('Готовые файлы', s.files.map(file).join(''))}</div>` : ''}${s.lists.length ? `<div class="doc">${s.lists.map((l) => row(l.title, l.items.map((i) => pair(i.title, i.text)))).join('')}</div>` : ''}` };
}
