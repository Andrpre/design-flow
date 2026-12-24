// Блоки, из которых собран результат этапа. Имя блока — это type в result.json.
// Модуль блока: { render(block) → разметка, arrange?(blocks) → блоки этого типа в нужном порядке }.
import { trouble } from '../parts.mjs';
import compare from './compare.mjs';
import directions from './directions.mjs';
import feedback from './feedback.mjs';
import files from './files.mjs';
import findings from './findings.mjs';
import gallery from './gallery.mjs';
import list from './list.mjs';
import matrix from './matrix.mjs';

export const BLOCKS = { list, directions, matrix, gallery, compare, findings, feedback, files };
const known = (type) => Object.hasOwn(BLOCKS, type ?? '');

function draw(block) {
  if (!known(block.type)) return trouble('Незнакомый блок', `Доска не умеет показывать «${block.type}». Обновите скилл design-board.`);
  try { return BLOCKS[block.type].render(block); } catch { return trouble('Блок не получилось показать', 'Попросите агента проверить файлы задачи.'); }
}

// Блоки, у которых несколько версий (снимки, круги правок), идут первыми, свежие сверху.
function arrange(blocks) {
  const types = [...new Set(blocks.map((b) => b.type))].filter((t) => known(t) && BLOCKS[t].arrange && blocks.filter((b) => b.type === t).length > 1);
  return [...types.flatMap((t) => BLOCKS[t].arrange(blocks.filter((b) => b.type === t))), ...blocks.filter((b) => !types.includes(b.type))];
}

export const drawBlocks = (blocks) => arrange(blocks).map((b) => `<div>${draw(b)}</div>`).join('');
