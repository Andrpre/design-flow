// Связь с программой доски: раз в две секунды спрашиваем, изменилось ли что-нибудь.
const EVERY = 2000, HIDDEN = 60000;

export function watch({ onTasks, onAlive, onLost }) {
  let tag = '', timer;
  async function poll() {
    clearTimeout(timer);
    try {
      const r = await fetch('/api/board', { headers: tag ? { 'If-None-Match': tag } : {}, cache: 'no-store' });
      if (r.status === 200) { tag = r.headers.get('ETag') || ''; await onTasks((await r.json()).tasks); } else if (r.status !== 304) throw new Error(r.status);
      onAlive();
    } catch { onLost(); }
    timer = setTimeout(poll, document.hidden ? HIDDEN : EVERY);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  return poll();
}
