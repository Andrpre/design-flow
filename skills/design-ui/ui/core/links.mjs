// Адреса доски: #/t/<задача>/<этап>/<что открыто>-<номер>. Номера с единицы.
export const to = {
  task: (t) => `#/t/${t.id}`, brand: (b) => `#/b/${b.id}`, stage: (t, s) => `#/t/${t.id}/${s.id}`,
  /** to.at(t, stage, { shot: 0, v: 1 }) → #/t/a/layout/shot-1/v-2 */
  at: (t, s, open) => [`#/t/${t.id}/${s.id}`, ...Object.entries(open).map(([k, n]) => `${k}-${n + 1}`)].join('/'),
};
/** Хвост адреса обратно: ['shot-1', 'v-2'] → { shot: 0, v: 1 }. */
export const opened = (args) => Object.fromEntries(args.map((a) => /^(shot|v|check|round)-(\d+)$/.exec(a)).filter(Boolean).map((m) => [m[1], m[2] - 1]));
