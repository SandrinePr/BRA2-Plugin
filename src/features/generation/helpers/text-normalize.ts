/**
 * Defensive repair for UTF-8 misread as Windows-1252 (classic mojibake).
 * Pairs match real CP1252 decoding of UTF-8 bytes — safe no-op on correct UTF-8.
 */

const MOJIBAKE_PAIRS: Array<[string, string]> = [
  // Order matters: longer / more specific first where needed.
  // En/em dashes: UTF-8 E2 80 93/94 → CP1252 â€œ / â€ (third char is U+201C/U+201D)
  ['\u00E2\u20AC\u201C', '\u2013'], // â€“ → –
  ['\u00E2\u20AC\u201D', '\u2014'], // â€” → —
  // Curly double quotes: E2 80 9C/9D → â€œ / â€
  ['\u00E2\u20AC\u0153', '\u201C'], // â€œ → “
  ['\u00E2\u20AC\u009D', '\u201D'], // â€ → ”
  // Curly singles: E2 80 98/99 → â€˜ / â€™ (™)
  ['\u00E2\u20AC\u02DC', '\u2018'], // â€˜ → ‘
  ['\u00E2\u20AC\u2122', '\u2019'], // â€™ → ’
  // Bullet / ellipsis
  ['\u00E2\u20AC\u00A2', '\u2022'], // â€¢ → •
  ['\u00E2\u20AC\u00A6', '\u2026'], // â€¦ → …
  // Euro: E2 82 AC → â‚¬
  ['\u00E2\u201A\u00AC', '\u20AC'], // â‚¬ → €
  // Guillemets
  ['\u00C2\u00AB', '\u00AB'], // Â« → «
  ['\u00C2\u00BB', '\u00BB'], // Â» → »
  // Check / cross (✓ ✕)
  ['\u00E2\u0153\u201C', '\u2713'],
  ['\u00E2\u0153\u201D', '\u2713'],
  ['\u00E2\u0153\u2022', '\u2715'],
  // Latin-1 C1 control form of the same UTF-8 bytes
  ['\u00E2\u0080\u0093', '\u2013'],
  ['\u00E2\u0080\u0094', '\u2014'],
  ['\u00E2\u0080\u009C', '\u201C'],
  ['\u00E2\u0080\u009D', '\u201D'],
  ['\u00E2\u0080\u0098', '\u2018'],
  ['\u00E2\u0080\u0099', '\u2019'],
  ['\u00E2\u0080\u00A2', '\u2022'],
  ['\u00E2\u0080\u00A6', '\u2026'],
  // Accented Latin (Ã« Ã© Ã´ …)
  ['\u00C3\u00AB', '\u00EB'],
  ['\u00C3\u00A9', '\u00E9'],
  ['\u00C3\u00A8', '\u00E8'],
  ['\u00C3\u00A1', '\u00E1'],
  ['\u00C3\u00A0', '\u00E0'],
  ['\u00C3\u00A4', '\u00E4'],
  ['\u00C3\u00B6', '\u00F6'],
  ['\u00C3\u00BC', '\u00FC'],
  ['\u00C3\u00B3', '\u00F3'],
  ['\u00C3\u00B2', '\u00F2'],
  ['\u00C3\u00B1', '\u00F1'],
  ['\u00C3\u00A7', '\u00E7'],
  ['\u00C3\u00B4', '\u00F4'],
  ['\u00C3\u00AE', '\u00EE'],
  ['\u00C3\u00AF', '\u00EF'],
  ['\u00C3\u00AA', '\u00EA'],
  ['\u00C3\u0089', '\u00C9'],
  ['\u00C3\u0088', '\u00C8'],
  ['\u00C3\u008B', '\u00CB'],
  ['\u00C2\u00B7', '\u00B7'], // ·
];

/**
 * Normalize text before writing to Figma TextNode.characters / names.
 */
export function normalizeGeneratedText(value: string): string {
  if (!value) {
    return value;
  }

  let text = value;
  for (const [bad, good] of MOJIBAKE_PAIRS) {
    if (text.includes(bad)) {
      text = text.split(bad).join(good);
    }
  }

  // Lone Â before whitespace/punctuation.
  text = text.replace(/\u00C2(?=[\s.,;:!?\-/«»])/g, '');
  text = text.replace(/\u00C2$/g, '');

  return text;
}

/** Deep-normalize every string in a JSON-compatible value (analysis objects). */
export function normalizeGeneratedValue<T>(value: T): T {
  if (typeof value === 'string') {
    return normalizeGeneratedText(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeGeneratedValue(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      out[key] = normalizeGeneratedValue(child);
    }
    return out as T;
  }
  return value;
}

/** True when text still contains classic mojibake markers. */
export function hasMojibakeMarkers(value: string): boolean {
  return (
    value.includes('\u00E2\u20AC') ||
    value.includes('\u00E2\u0080') ||
    value.includes('\u00E2\u201A') ||
    value.includes('\u00C2\u00AB') ||
    /[\u00C3][\u0080-\u00BF]/.test(value) ||
    /\u00C2[\s.,;:!?\-/«»]/.test(value) ||
    value.includes('\uFFFD')
  );
}
