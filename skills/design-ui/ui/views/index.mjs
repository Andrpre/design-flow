// Из чего складывается экран этапа, по порядку. Вид: ({ t, d, s, open }) → { main, aside?, images? } или null, если показать нечего.
// t — задача, d — досье, s — этап из него, open — что открыто: { shot, v, check, round }.
import brief from './brief.mjs';
import check from './check.mjs';
import ideas from './ideas.mjs';
import letter from './letter.mjs';
import pairs from './pairs.mjs';
import rest from './rest.mjs';
import shots from './shots.mjs';

export const VIEWS = [brief, ideas, pairs, shots, check, letter, rest];
