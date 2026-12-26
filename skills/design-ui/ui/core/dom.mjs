export const $ = (s) => document.querySelector(s);

/** Меняет участок, только если изменилась разметка. Фокус остаётся на той же ссылке или кнопке. */
export function patch(el, html) {
  if (el._html === html) return false;
  const on = el.contains(document.activeElement) ? document.activeElement : null, key = on && (on.getAttribute('href') || on.dataset.key);
  el.innerHTML = html; el._html = html;
  if (key) [...el.querySelectorAll('a, button')].find((x) => (x.getAttribute('href') || x.dataset.key) === key)?.focus({ preventScroll: true });
  return true;
}
