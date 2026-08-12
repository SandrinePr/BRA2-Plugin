import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import {
  STRUCTURAL,
  contrastTextColor,
  getUsableBrandColors,
  parseHexToRgb,
  type RgbColor,
  type UsableBrandColor,
} from '../helpers/colors';

export function resolveColorReference(
  reference: string,
  analysis: BrandAnalysisResult,
): UsableBrandColor | null {
  const ref = reference.trim().toLowerCase();
  if (!ref) {
    return null;
  }

  const usable = getUsableBrandColors(analysis.colors);
  const byName = usable.find((color) => color.name.toLowerCase() === ref);
  if (byName) {
    return byName;
  }

  const byHex = usable.find(
    (color) => color.hex.toLowerCase() === normalizeRefHex(ref).toLowerCase(),
  );
  if (byHex) {
    return byHex;
  }

  // Only accept a raw hex if it already exists in the analysis colors list.
  const parsed = parseHexToRgb(reference);
  if (!parsed) {
    return null;
  }

  return (
    usable.find((color) => colorsEqual(color.rgb, parsed)) ?? null
  );
}

export function resolveFillColor(
  reference: string,
  analysis: BrandAnalysisResult,
  fallback: RgbColor,
): RgbColor {
  return resolveColorReference(reference, analysis)?.rgb ?? fallback;
}

export function resolveTextColor(
  reference: string,
  analysis: BrandAnalysisResult,
  background: RgbColor,
): RgbColor {
  const explicit = resolveColorReference(reference, analysis);
  if (explicit) {
    return explicit.rgb;
  }
  return contrastTextColor(background);
}

function normalizeRefHex(value: string): string {
  const cleaned = value.startsWith('#') ? value : `#${value}`;
  return cleaned.toUpperCase();
}

function colorsEqual(a: RgbColor, b: RgbColor): boolean {
  return (
    Math.abs(a.r - b.r) < 0.002 &&
    Math.abs(a.g - b.g) < 0.002 &&
    Math.abs(a.b - b.b) < 0.002
  );
}

export { STRUCTURAL };
