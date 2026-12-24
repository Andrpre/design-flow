// Перерисовка по участкам: трогаем только тот, где изменилась разметка.
export const $ = (s) => document.querySelector(s);

/** Участок экрана: класс, тег, разметка и, если нужно, атрибуты. */
export const part = (cls, tag, html, attrs = '') => ({ cls, tag, html, attrs });

export function patch(el, html) {
  if (el._html === html) return false;
  el.innerHTML = html; el._html = html;
  return true;
}

/** screen: { cls, tag?, parts }. fresh подсвечивает участки, которые обновились сами. */
export function paint(view, { cls, tag = 'div', parts }, fresh = false) {
  const shape = cls + parts.map((p) => p.tag).join();
  if (view._shape !== shape) {
    const wrap = document.createElement(tag); wrap.className = cls;
    wrap.innerHTML = parts.map((p) => `<${p.tag} ${p.attrs}></${p.tag}>`).join('');
    view.replaceChildren(wrap); view._shape = shape;
  }
  parts.forEach((p, i) => {
    const el = view.firstChild.children[i], focus = el.contains(document.activeElement) ? document.activeElement.dataset : null;
    const changed = patch(el, p.html); el.className = p.cls;
    if (changed && fresh) { void el.offsetWidth; el.classList.add('fresh'); }
    if (changed && focus?.step) el.querySelector(`[data-step="${CSS.escape(focus.step)}"]`)?.focus({ preventScroll: true });
  });
}
