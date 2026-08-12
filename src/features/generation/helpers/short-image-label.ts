/**
 * Short visible labels for image placeholders.
 * Long Claude imageBriefs must never appear as design copy.
 */

const MAX_LABEL_CHARS = 28;

const FALLBACKS = {
  website: 'Hero afbeelding',
  social: 'Sfeerbeeld',
  campaign: 'Campagnebeeld',
  card: 'Merkbeeld',
} as const;

/**
 * Converts a verbose image brief into a short UI placeholder label.
 * Prefers the first phrase / clause; truncates aggressively.
 */
export function shortImageLabel(
  imageBrief: string | undefined | null,
  fallback: keyof typeof FALLBACKS | string = 'website',
): string {
  const defaultLabel =
    typeof fallback === 'string' && fallback in FALLBACKS
      ? FALLBACKS[fallback as keyof typeof FALLBACKS]
      : fallback;

  const raw = (imageBrief ?? '').trim();
  if (!raw) {
    return defaultLabel;
  }

  // Take first sentence / clause only.
  let label = raw.split(/[.;:\n|]/)[0]?.trim() ?? raw;
  // Drop common prompt fluff words.
  label = label
    .replace(
      /\b(shot|photo|photograph|photography|close-up|closeup|editorial|cinematic|moody|warm light|natural light|composition|crop|mood|style)\b/gi,
      '',
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (!label) {
    return defaultLabel;
  }

  if (label.length > MAX_LABEL_CHARS) {
    label = `${label.slice(0, MAX_LABEL_CHARS - 1).trim()}…`;
  }

  return label;
}
