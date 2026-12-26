// Где в письме стоят слова из цитаты. Сверка та же, что в feedback.mjs: регистр, ё, кавычки и переносы не важны.
const words = (s) => [...String(s ?? '').matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ w: m[0].toLowerCase().replace(/ё/g, 'е'), at: m.index, end: m.index + m[0].length }));

function find(letter, used, quote) {
  const spans = []; let from = 0;
  for (const part of String(quote ?? '').split(/…|\.{3}/).map(words).filter((p) => p.length)) {
    const hits = []; for (let i = from; i + part.length <= letter.length; i++) if (part.every((x, k) => x.w === letter[i + k].w)) hits.push(i);
    if (!hits.length) return null;
    const i = hits.find((h) => !used[h]) ?? hits[0]; spans.push([i, i + part.length]); from = i + part.length;
  }
  return spans.length ? spans : null;
}

/** Абзацы, а внутри абзаца — предложения, если в нём несколько просьб: у каждой своё решение. Куски вместе дают исходный текст. */
function pieces(text, starts) {
  const cuts = new Set(); let from = null;
  for (const s of [...starts].sort((a, b) => a - b)) {
    if (from !== null && !text.slice(from, s).includes('\n')) { const ends = [...text.slice(from, s).matchAll(/[.!?…;]+[»")]*\s+/g)]; if (ends.length) cuts.add(from + ends.at(-1).index + ends.at(-1)[0].length); }
    from = s;
  }
  return (text.match(/[^\n]*\n|[^\n]+$/g) || []).flatMap(((at) => (line) => { const end = at + line.length, inside = [...cuts].filter((c) => c > at && c < end), out = [at, ...inside].map((a, i) => text.slice(a, inside[i] ?? end)); at = end; return out; })(0));
}

/** Письмо по абзацам: { lines: [{ bits: [{ text, mark }], items }], rest }. items — правки, чьи слова начинаются в абзаце; rest — чьих слов в письме нет. */
export function layout(text, items) {
  const ws = words(text), used = [], marks = [], starts = new Map(), rest = [];
  for (const p of items) {
    [p, ...(Array.isArray(p.also) ? p.also : []), ...(Array.isArray(p.against) ? p.against : [])].forEach((q, n) => {
      const spans = text ? find(ws, used, q?.quote) : null;
      if (!spans) { if (!n) rest.push(p); return; }
      spans.forEach(([a, b]) => { used.fill(true, a, b); for (let i = a; i < b; i++) used[i] = true; marks.push([ws[a].at, ws[b - 1].end]); });
      if (!n) starts.set(p, ws[spans[0][0]].at);
    });
  }
  const lines = []; let at = 0;
  for (const raw of pieces(text || '', [...starts.values()])) {
    const from = at + (/^\s*(?:#+\s+|>\s?)?/.exec(raw)[0].length), end = at + raw.trimEnd().length; at += raw.length;
    if (from >= end) continue;
    const bits = []; let i = from;
    for (const [a, b] of marks.map(([a, b]) => [Math.max(a, from), Math.min(b, end)]).filter(([a, b]) => a < b).sort((x, y) => x[0] - y[0])) {
      if (b <= i) continue;
      if (a > i) bits.push({ text: text.slice(i, a) });
      bits.push({ text: text.slice(Math.max(a, i), b), mark: true }); i = b;
    }
    if (i < end) bits.push({ text: text.slice(i, end) });
    lines.push({ bits, items: [...starts].filter(([, s]) => s >= from && s < end).sort((x, y) => x[1] - y[1]).map(([p]) => p) });
  }
  return { lines, rest };
}
