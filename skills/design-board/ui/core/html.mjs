// Текст из файлов задачи попадает на страницу только через esc.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const isWeb = (s) => /^https?:\/\//i.test(s || '');
export const num = (v) => String(v).replace('.', ',');
export const date = (d) => {
  const x = new Date(String(d).length === 10 ? `${d}T12:00` : d);
  if (isNaN(x)) return String(d ?? '');
  return x.toLocaleDateString('ru', { day: 'numeric', month: 'long', ...(x.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
};
