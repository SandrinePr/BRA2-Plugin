export type ResolvedFont = {
  family: string;
  style: string;
  usedFallback: boolean;
  requestedFamily: string;
};

const FALLBACK_FONT = { family: 'Inter', style: 'Regular' } as const;

/**
 * Loads a Figma font. Inter is only a technical fallback when the brand font
 * is unavailable — the analysis result itself is never modified.
 */
export async function resolveFont(
  requestedFamily: string,
  requestedWeight: string,
): Promise<ResolvedFont> {
  const family = requestedFamily.trim();
  const styles = buildStyleCandidates(requestedWeight);

  if (family) {
    for (const style of styles) {
      try {
        await figma.loadFontAsync({ family, style });
        return {
          family,
          style,
          usedFallback: false,
          requestedFamily: family,
        };
      } catch {
        // Try next style/family candidate.
      }
    }
  }

  try {
    await figma.loadFontAsync(FALLBACK_FONT);
    return {
      family: FALLBACK_FONT.family,
      style: FALLBACK_FONT.style,
      usedFallback: true,
      requestedFamily: family || '(geen font opgegeven)',
    };
  } catch {
    throw new Error('FONT_LOAD_FAILED');
  }
}

export async function loadStructuralFonts(): Promise<void> {
  const styles = ['Regular', 'Medium', 'Semi Bold', 'Bold'] as const;
  for (const style of styles) {
    await figma.loadFontAsync({ family: 'Inter', style });
  }
}

export async function ensureFontStyle(
  font: ResolvedFont,
  preferredStyle: string,
): Promise<ResolvedFont> {
  try {
    await figma.loadFontAsync({ family: font.family, style: preferredStyle });
    return {
      ...font,
      style: preferredStyle,
    };
  } catch {
    await figma.loadFontAsync({ family: font.family, style: font.style });
    return font;
  }
}

function buildStyleCandidates(weight: string): string[] {
  const normalized = weight.trim().toLowerCase();
  const preferred = mapWeightToStyle(normalized);
  const defaults = ['Regular', 'Medium', 'Bold', 'Semi Bold', 'Light'];
  return [preferred, ...defaults.filter((style) => style !== preferred)];
}

function mapWeightToStyle(weight: string): string {
  if (!weight) {
    return 'Regular';
  }

  if (
    weight.includes('black') ||
    weight.includes('heavy') ||
    weight === '900' ||
    weight === '800'
  ) {
    return 'Bold';
  }

  if (weight.includes('bold') || weight === '700') {
    return 'Bold';
  }

  if (
    weight.includes('semi') ||
    weight.includes('demi') ||
    weight === '600'
  ) {
    return 'Semi Bold';
  }

  if (weight.includes('medium') || weight === '500') {
    return 'Medium';
  }

  if (weight.includes('light') || weight === '300' || weight === '200') {
    return 'Light';
  }

  return 'Regular';
}
