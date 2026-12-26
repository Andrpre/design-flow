import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../skills', import.meta.url));
const names = fs.readdirSync(root);
const docs = names.flatMap((n) => fs.readdirSync(path.join(root, n), { recursive: true }).filter((f) => f.endsWith('.md') && !f.startsWith('ui')).map((f) => ({ skill: n, file: `${n}/${f}`, text: fs.readFileSync(path.join(root, n, f), 'utf8') })));

test('имя скилла совпадает с папкой, описание не длиннее 1024 знаков', () => {
  for (const n of names) {
    const [, name, about] = /^---\nname: (\S+)\ndescription: (.+)\n/.exec(fs.readFileSync(path.join(root, n, 'SKILL.md'), 'utf8'));
    assert.equal(name, n); assert.ok([...about].length <= 1024, `${n}: ${about.length}`); assert.doesNotMatch(about, /: /, n);
  }
});

test('скиллы ссылаются только на существующие файлы', () => {
  for (const { skill, file, text } of docs) {
    for (const [, p] of text.matchAll(/<skill>\/([\w./-]+)/g)) assert.ok(fs.existsSync(path.join(root, skill, p)), `${file}: ${p}`);
    for (const [, p] of text.matchAll(/`(references\/[\w.-]+)`/g)) assert.ok(fs.existsSync(path.join(root, skill, p)), `${file}: ${p}`);
  }
});

test('все упомянутые операции описаны', () => {
  const known = new Set([...fs.readFileSync(path.join(root, 'design-setup/references/operations.md'), 'utf8').matchAll(/^\| `(\w+\.\w+)` \|/gm)].map((m) => m[1]));
  assert.ok(known.size > 5);
  for (const { file, text } of docs) for (const [op] of text.matchAll(/\b(?:ticket|doc|design|web|image|reply)\.(?!md\b)[a-z]+\b/g)) assert.ok(known.has(op), `${file}: ${op}`);
});
