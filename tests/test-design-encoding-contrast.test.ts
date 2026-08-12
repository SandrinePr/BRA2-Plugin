/**
 * Encoding + contrast tests for Genereer Brand Guide.
 * No Claude call, no Figma runtime — helpers + brand surface matrix.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  contrastRatio,
  getReadableTextColor,
  hexToRgb,
  type RgbColor,
} from '../src/features/generation/helpers/colors.ts';
import {
  hasMojibakeMarkers,
  normalizeGeneratedText,
  normalizeGeneratedValue,
} from '../src/features/generation/helpers/text-normalize.ts';

const CANONICAL =
  'Bistrôt Bryan – “Verrassend vertrouwd” · hiërarchie · café';

/** Real Windows-1252 decoding of UTF-8 bytes (what Figma saw from the stale bundle). */
function cp1252Mojibake(utf8Bytes: number[]): string {
  return new TextDecoder('windows-1252').decode(Uint8Array.from(utf8Bytes));
}

const BRAND = {
  black: '#000000',
  darkGrey: '#262625',
  grey: '#4C4C4C',
  darkOlive: '#524C3F',
  lightOlive: '#8D8B7E',
  warmTaupe: '#C2B5A2',
  lightBeige: '#F2EEE8',
  offWhite: '#F7F5F2',
  matteBrown: '#956B3D',
} as const;

const BRAND_CANDIDATES = Object.values(BRAND).map((hex) => hexToRgb(hex));

function rgbToHex(color: RgbColor): string {
  const toHex = (channel: number) =>
    Math.round(channel * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}

describe('Brand Guide encoding', () => {
  it('keeps the canonical Dutch/typography string intact', () => {
    const out = normalizeGeneratedText(CANONICAL);
    assert.equal(out, CANONICAL);
    assert.equal(hasMojibakeMarkers(out), false);
  });

  it('repairs real CP1252 mojibake from UTF-8 bytes', () => {
    const broken = [
      'Bistr',
      cp1252Mojibake([0xc3, 0xb4]), // ô
      't Bryan ',
      cp1252Mojibake([0xe2, 0x80, 0x93]), // –
      ' ',
      cp1252Mojibake([0xe2, 0x80, 0x9c]), // “
      'Verrassend vertrouwd',
      cp1252Mojibake([0xe2, 0x80, 0x9d]), // ”
      ' ',
      cp1252Mojibake([0xc2, 0xb7]), // ·
      ' hi',
      cp1252Mojibake([0xc3, 0xab]), // ë
      'rarchie ',
      cp1252Mojibake([0xc2, 0xb7]),
      ' caf',
      cp1252Mojibake([0xc3, 0xa9]), // é
    ].join('');

    const fixed = normalizeGeneratedText(broken);
    assert.equal(fixed, CANONICAL);
    assert.equal(hasMojibakeMarkers(fixed), false);
    assert.equal(fixed.includes('\u00E2'), false);
    assert.equal(fixed.includes('\u00C3'), false);
    assert.equal(fixed.includes('\u00C2'), false);
    assert.equal(fixed.includes('\uFFFD'), false);
  });

  it('repairs Don’t, em-dash, bullet and euro mojibake', () => {
    assert.equal(
      normalizeGeneratedText(`Do & Don${cp1252Mojibake([0xe2, 0x80, 0x99])}t`),
      'Do & Don’t',
    );
    assert.equal(
      normalizeGeneratedText(`A ${cp1252Mojibake([0xe2, 0x80, 0x94])} B`),
      'A — B',
    );
    assert.equal(
      normalizeGeneratedText(cp1252Mojibake([0xe2, 0x80, 0xa2])),
      '•',
    );
    assert.equal(
      normalizeGeneratedText(`${cp1252Mojibake([0xe2, 0x82, 0xac])}24`),
      '€24',
    );
  });

  it('deep-normalizes analysis string trees', () => {
    const analysis = {
      brandName: `Bistr${cp1252Mojibake([0xc3, 0xb4])}t Bryan`,
      dos: [`Do ${cp1252Mojibake([0xe2, 0x80, 0x94])} keep`],
      nested: { label: `hi${cp1252Mojibake([0xc3, 0xab])}rarchie` },
    };
    const clean = normalizeGeneratedValue(analysis);
    assert.equal(clean.brandName, 'Bistrôt Bryan');
    assert.equal(clean.dos[0], 'Do — keep');
    assert.equal(clean.nested.label, 'hiërarchie');
  });

  it('frame-builder source has no mojibake markers', () => {
    const source = readFileSync(
      'src/features/generation/helpers/frame-builder.ts',
      'utf8',
    );
    assert.equal(hasMojibakeMarkers(source), false);
    assert.equal(source.includes('\u00E2\u20AC'), false);
    assert.equal(source.includes('\uFFFD'), false);
    assert.match(source, /hiërarchie/);
    assert.match(source, /Design system/);
    assert.match(source, /Do & Don/);
    assert.match(source, /€\d+/);
    assert.match(source, /Menu du soir|Entrecôte|Reserveer/);
  });
});

describe('Brand Guide contrast helper', () => {
  it('picks light text on dark brand backgrounds', () => {
    const bg = hexToRgb(BRAND.black);
    const ink = getReadableTextColor(bg, { candidates: BRAND_CANDIDATES });
    const ratio = contrastRatio(bg, ink);
    assert.ok(ratio >= 4.5, `expected >=4.5 got ${ratio.toFixed(2)} for ${rgbToHex(ink)}`);
  });

  it('picks dark text on light brand backgrounds', () => {
    const bg = hexToRgb(BRAND.offWhite);
    const ink = getReadableTextColor(bg, {
      preferred: hexToRgb(BRAND.darkGrey),
      candidates: BRAND_CANDIDATES,
    });
    const ratio = contrastRatio(bg, ink);
    assert.ok(ratio >= 4.5, `expected >=4.5 got ${ratio.toFixed(2)}`);
    assert.equal(rgbToHex(ink), BRAND.darkGrey);
  });

  it('never keeps grey-on-olive below AA', () => {
    const bg = hexToRgb(BRAND.lightOlive);
    const ink = getReadableTextColor(bg, {
      preferred: hexToRgb(BRAND.grey),
      candidates: BRAND_CANDIDATES,
    });
    assert.ok(contrastRatio(bg, ink) >= 4.5);
  });

  it('allows 3:1 for large text when needed', () => {
    const bg = hexToRgb(BRAND.lightOlive);
    const ink = getReadableTextColor(bg, {
      candidates: BRAND_CANDIDATES,
      largeText: true,
    });
    assert.ok(contrastRatio(bg, ink) >= 3);
  });
});

describe('Brand Guide component contrast matrix', () => {
  const cases: Array<{
    component: string;
    background: string;
    preferred?: string;
    largeText?: boolean;
  }> = [
    { component: 'Navigation', background: BRAND.offWhite },
    { component: 'Primary button', background: BRAND.matteBrown, largeText: true },
    { component: 'Menu card', background: BRAND.offWhite },
    { component: 'Signature menu title', background: BRAND.lightBeige, largeText: true },
    { component: 'Reservation card', background: BRAND.darkOlive },
    { component: 'Dish card', background: BRAND.lightBeige },
    { component: 'Dish image / hero preview', background: BRAND.warmTaupe },
    { component: 'Quote card', background: BRAND.darkGrey },
    { component: 'Beeldrichting hero', background: BRAND.darkOlive },
    { component: 'Beeldrichting detail', background: BRAND.warmTaupe },
    { component: 'Beeldrichting accent', background: BRAND.darkOlive },
    { component: 'Beeldrichting editorial', background: BRAND.offWhite },
    { component: 'Do & Don’t card', background: BRAND.offWhite },
    {
      component: 'Caption on taupe',
      background: BRAND.warmTaupe,
      preferred: BRAND.grey,
    },
  ];

  it('reports readable text colors for all showcase surfaces', () => {
    const failures: string[] = [];
    const report: string[] = [];

    for (const item of cases) {
      const bg = hexToRgb(item.background);
      const preferred = item.preferred ? hexToRgb(item.preferred) : null;
      const ink = getReadableTextColor(bg, {
        preferred,
        candidates: BRAND_CANDIDATES,
        largeText: item.largeText,
      });
      const ratio = contrastRatio(bg, ink);
      const min = item.largeText ? 3 : 4.5;
      const passed = ratio >= min;
      report.push(
        `${passed ? 'PASS' : 'FAIL'} | ${item.component} | bg ${item.background} | text ${rgbToHex(ink)} | ${ratio.toFixed(2)}:1`,
      );
      if (!passed) {
        failures.push(
          `${item.component}: ${item.background} / ${rgbToHex(ink)} = ${ratio.toFixed(2)} (need ${min})`,
        );
      }
    }

    // eslint-disable-next-line no-console
    console.log('contrast report\n' + report.join('\n'));
    assert.equal(failures.length, 0, failures.join('\n'));
  });
});
