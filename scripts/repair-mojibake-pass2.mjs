/**
 * Second pass: remaining curly-quote mojibake.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const target = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/features/generation/helpers/frame-builder.ts',
);

function u(...codes) {
  return String.fromCodePoint(...codes);
}

const pairs = [
  // â + € + œ → “
  [u(0xe2, 0x20ac, 0x153), u(0x201c)],
  // â + € + U+009D → ”
  [u(0xe2, 0x20ac, 0x9d), u(0x201d)],
  // â + € + U+009C → “
  [u(0xe2, 0x20ac, 0x9c), u(0x201c)],
];

let text = readFileSync(target, 'utf8');
for (const [bad, good] of pairs) {
  text = text.split(bad).join(good);
}
writeFileSync(target, text, 'utf8');
console.log('still', text.includes('\u00E2\u20AC'));
const m = text.match(/.{0,2}\$\{quoteLine\(theme\)\}.?/);
console.log('quote', JSON.stringify(m && m[0]), m && [...m[0]].map((c) => c.codePointAt(0).toString(16)).join(' '));
