import type { BrandColor } from '../../../../shared/brand-analysis';

export type RgbColor = {
  r: number;
  g: number;
  b: number;
};

export type UsableBrandColor = {
  name: string;
  hex: string;
  usage: string;
  rgb: RgbColor;
};

/** Structural layout colors only — not brand style fallbacks. */
export const STRUCTURAL = {
  pageBackground: hexToRgb('#FFFFFF'),
  text: hexToRgb('#1A1A1A'),
  mutedText: hexToRgb('#5C5C5C'),
  surface: hexToRgb('#F5F5F5'),
  border: hexToRgb('#E0E0E0'),
} as const;

export function getUsableBrandColors(colors: BrandColor[]): UsableBrandColor[] {
  const usable: UsableBrandColor[] = [];

  for (const color of colors) {
    const rgb = parseHexToRgb(color.hex);
    if (!rgb) {
      continue;
    }

    usable.push({
      name: color.name.trim(),
      hex: normalizeHex(color.hex),
      usage: color.usage.trim(),
      rgb,
    });
  }

  return usable;
}

export function parseHexToRgb(value: string): RgbColor | null {
  const trimmed = value.trim();
  const short = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const [r, g, b] = short[1].split('').map((ch) => Number.parseInt(ch + ch, 16) / 255);
    return { r, g, b };
  }

  const full = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!full) {
    return null;
  }

  return hexToRgb(`#${full[1]}`);
}

export function hexToRgb(hex: string): RgbColor {
  const raw = hex.replace('#', '');
  return {
    r: Number.parseInt(raw.slice(0, 2), 16) / 255,
    g: Number.parseInt(raw.slice(2, 4), 16) / 255,
    b: Number.parseInt(raw.slice(4, 6), 16) / 255,
  };
}

export function normalizeHex(value: string): string {
  const rgb = parseHexToRgb(value);
  if (!rgb) {
    return value.trim();
  }

  const toHex = (channel: number) =>
    Math.round(channel * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();

  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function contrastTextColor(background: RgbColor): RgbColor {
  const luminance = 0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b;
  return luminance > 0.55 ? STRUCTURAL.text : hexToRgb('#FFFFFF');
}

/** WCAG relative luminance for sRGB channels in 0–1. */
export function relativeLuminance(color: RgbColor): number {
  const toLinear = (channel: number): number =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  const r = toLinear(color.r);
  const g = toLinear(color.g);
  const b = toLinear(color.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two sRGB colors. */
export function contrastRatio(a: RgbColor, b: RgbColor): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export type ReadableTextOptions = {
  /** Preferred brand text color when it already meets contrast. */
  preferred?: RgbColor | null;
  /** Brand palette candidates (dark/light neutrals, primary, etc.). */
  candidates?: RgbColor[];
  /** Large text (≥18px regular / ≥14px bold) may use 3:1. */
  largeText?: boolean;
};

/**
 * Pick the most readable text color against a background.
 * Prefers brand candidates; falls back to near-black / near-white.
 */
export function getReadableTextColor(
  background: RgbColor,
  options?: ReadableTextOptions,
): RgbColor {
  const minRatio = options?.largeText ? 3 : 4.5;
  const pool: RgbColor[] = [];
  const push = (color: RgbColor | null | undefined) => {
    if (!color) return;
    if (pool.some((item) => colorsEqual(item, color))) return;
    pool.push(color);
  };

  push(options?.preferred ?? null);
  for (const color of options?.candidates ?? []) {
    push(color);
  }
  // Fallbacks only when no brand candidates were supplied.
  if (!options?.candidates?.length) {
    push(hexToRgb('#000000'));
    push(hexToRgb('#262625'));
    push(hexToRgb('#F7F5F2'));
    push(hexToRgb('#FFFFFF'));
  }

  if (pool.length === 0) {
    push(hexToRgb('#000000'));
    push(hexToRgb('#FFFFFF'));
  }

  // Keep preferred brand color when it already meets the threshold.
  if (options?.preferred) {
    const preferredRatio = contrastRatio(background, options.preferred);
    if (preferredRatio >= minRatio) {
      return options.preferred;
    }
  }

  const passing = pool.filter(
    (candidate) => contrastRatio(background, candidate) >= minRatio,
  );
  if (passing.length > 0) {
    return passing.reduce((best, candidate) =>
      contrastRatio(background, candidate) > contrastRatio(background, best)
        ? candidate
        : best,
    );
  }

  return pool.reduce((best, candidate) =>
    contrastRatio(background, candidate) > contrastRatio(background, best)
      ? candidate
      : best,
  );
}

function colorsEqual(a: RgbColor, b: RgbColor): boolean {
  return (
    Math.abs(a.r - b.r) < 0.002 &&
    Math.abs(a.g - b.g) < 0.002 &&
    Math.abs(a.b - b.b) < 0.002
  );
}
