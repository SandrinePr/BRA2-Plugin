/**
 * Repair mojibake in frame-builder.ts (ASCII-only script).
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
  // â + € + “  → –
  [u(0xe2, 0x20ac, 0x201c), u(0x2013)],
  // â + € + ”  → —
  [u(0xe2, 0x20ac, 0x201d), u(0x2014)],
  // â + € + ™  → ’
  [u(0xe2, 0x20ac, 0x2122), u(0x2019)],
  // â + € + ˜  → ‘
  [u(0xe2, 0x20ac, 0x2dc), u(0x2018)],
  // â + € + ¦  → …
  [u(0xe2, 0x20ac, 0xa6), u(0x2026)],
  // â + œ + “ / variants → ✓
  [u(0xe2, 0x153, 0x201c), u(0x2713)],
  [u(0xe2, 0x153, 0x201d), u(0x2713)],
  [u(0xe2, 0x153, 0x2022), u(0x2715)],
  // Ã« → ë etc.
  [u(0xc3, 0xab), u(0xeb)],
  [u(0xc3, 0xa9), u(0xe9)],
  [u(0xc3, 0xa8), u(0xe8)],
  [u(0xc3, 0xa1), u(0xe1)],
  [u(0xc3, 0xa0), u(0xe0)],
  [u(0xc3, 0xa4), u(0xe4)],
  [u(0xc3, 0xb6), u(0xf6)],
  [u(0xc3, 0xbc), u(0xfc)],
  [u(0xc3, 0xb3), u(0xf3)],
  [u(0xc3, 0xb2), u(0xf2)],
  [u(0xc3, 0xb1), u(0xf1)],
  [u(0xc3, 0xa7), u(0xe7)],
  [u(0xc3, 0xb4), u(0xf4)],
  [u(0xc3, 0xae), u(0xee)],
  [u(0xc3, 0xaf), u(0xef)],
  [u(0xc3, 0xaa), u(0xea)],
  [u(0xc2, 0xb7), u(0xb7)],
];

let buf = readFileSync(target);
if (buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
  buf = buf.subarray(3);
}
let text = buf.toString('utf8');
const before = text;

for (const [bad, good] of pairs) {
  text = text.split(bad).join(good);
}
text = text.replace(/\u00C2(?=[\s.,;:!?\-/])/g, '');

writeFileSync(target, text, 'utf8');

function dump(label, re) {
  const m = text.match(re);
  if (!m) {
    console.log(label, null);
    return;
  }
  console.log(
    label,
    JSON.stringify(m[0]),
    [...m[0]].map((c) => c.codePointAt(0).toString(16)).join(' '),
  );
}

console.log('changed', text !== before);
dump('frameName', /\$\{brandName\}.{0,20}Design system/);
dump('hierarchie', /hi.?rarchie/);
dump('cafe', /caf./);
dump('doDont', /Do & Don.?t/);
dump('checkmark', /buildRuleColumn\('Do',.{0,6}/);
console.log('stillMojibakeEuro', text.includes('\u00E2\u20AC'));
console.log(
  'stillMojibakeC3',
  /[\u00C3][\u0080-\u00BF]/.test(text),
);
