import type { BrandAnalysisResult, BrandTypography } from '../../../../shared/brand-analysis';
import { resolveColorReference } from '../ai-homepage/color-refs';
import {
  resolveBrandTheme,
  type BrandTheme,
} from '../helpers/brand-theme';
import {
  ensureFontStyle,
  resolveFont,
  type ResolvedFont,
} from '../helpers/fonts';

/**
 * Social-specific brand theme: heading/body fonts + role-based brand colors.
 */
export async function resolveSocialBrandTheme(
  analysis: BrandAnalysisResult,
): Promise<BrandTheme> {
  const theme = await resolveBrandTheme(analysis);
  const headingEntry = pickTypographyEntry(analysis.typography, 'heading');
  const bodyEntry = pickTypographyEntry(analysis.typography, 'body');

  const titleFont = headingEntry
    ? await resolveSocialFont(headingEntry.fontFamily, headingEntry.weight, 'Bold')
    : theme.titleFont;
  const bodyFont = bodyEntry
    ? await resolveSocialFont(bodyEntry.fontFamily, bodyEntry.weight, 'Regular')
    : theme.bodyFont;

  const primary = resolveColorReference('Primary', analysis) ?? theme.primary;
  const accent =
    resolveColorReference('Accent', analysis) ??
    resolveColorReference('Secondary', analysis) ??
    theme.accent ??
    primary;

  return {
    ...theme,
    primary,
    accent,
    brandFont: titleFont.usedFallback ? theme.brandFont : titleFont,
    titleFont,
    bodyFont,
  };
}

function pickTypographyEntry(
  typography: BrandTypography[],
  role: 'heading' | 'body',
): BrandTypography | null {
  const withFamily = typography.filter((entry) => entry.fontFamily.trim());
  if (withFamily.length === 0) {
    return null;
  }

  const headingPattern =
    /head|title|display|logo|h1|hero|uppercase|cap|sans|primary/i;
  const bodyPattern =
    /body|text|copy|paragraph|sub|content|regular|secondary|sans/i;

  if (role === 'heading') {
    return (
      withFamily.find((entry) =>
        headingPattern.test(`${entry.usage} ${entry.fontFamily}`),
      ) ?? withFamily[0]
    );
  }

  return (
    withFamily.find((entry) =>
      bodyPattern.test(`${entry.usage} ${entry.fontFamily}`),
    ) ??
    withFamily[1] ??
    withFamily[0]
  );
}

async function resolveSocialFont(
  requestedFamily: string,
  requestedWeight: string,
  preferredStyle: string,
): Promise<ResolvedFont> {
  for (const candidate of buildFontFamilyCandidates(requestedFamily)) {
    const resolved = await resolveFont(candidate, requestedWeight);
    if (!resolved.usedFallback) {
      return ensureFontStyle(resolved, preferredStyle);
    }
  }

  const fallback = await resolveFont(requestedFamily, requestedWeight);
  return ensureFontStyle(fallback, preferredStyle);
}

function buildFontFamilyCandidates(family: string): string[] {
  const trimmed = family.trim();
  if (!trimmed) {
    return [];
  }

  const candidates = new Set<string>();
  const push = (value: string) => {
    const next = value.trim();
    if (next) {
      candidates.add(next);
    }
  };

  push(trimmed);
  push(trimmed.replace(/\s+(Regular|Bold|Medium|Light|Black|Heavy)$/i, ''));
  push(`${trimmed} Pro`);
  push(`${trimmed} PT`);
  push(trimmed.replace(/\s+Pro(\s+Display)?$/i, ''));
  push(trimmed.split(/\s+/)[0] ?? trimmed);

  return [...candidates];
}
