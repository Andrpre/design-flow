// Текст из файлов попадает на страницу только через esc.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const isWeb = (s) => /^https?:\/\//i.test(s || '');
/** Дата словами. short — «24 дек», иначе «24 декабря». Другой год дописываем. */
export function date(d, short = false) {
  if (!d) return '';
  const x = new Date(String(d).length === 10 ? `${d}T12:00` : d);
  if (isNaN(x)) return String(d);
  return x.toLocaleDateString('ru', { day: 'numeric', month: short ? 'short' : 'long', ...(x.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }).replace('.', '');
}
export const time = (d) => new Date(d).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' });
export const count = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many}`;
