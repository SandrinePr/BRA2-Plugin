import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import {
  getUsableBrandColors,
  type UsableBrandColor,
} from './colors';
import {
  ensureFontStyle,
  loadStructuralFonts,
  resolveFont,
  type ResolvedFont,
} from './fonts';

export type BrandTheme = {
  brandName: string;
  summary: string;
  primary: UsableBrandColor | null;
  accent: UsableBrandColor | null;
  usableColors: UsableBrandColor[];
  brandFont: ResolvedFont | null;
  titleFont: ResolvedFont;
  bodyFont: ResolvedFont;
  missingNotes: string[];
  toneNotes: string[];
  visualNotes: string[];
  layoutNotes: string[];
  imageNotes: string[];
  logoNotes: string[];
};

export async function resolveBrandTheme(
  analysis: BrandAnalysisResult,
): Promise<BrandTheme> {
  await loadStructuralFonts();

  const usableColors = getUsableBrandColors(analysis.colors);
  const primary = usableColors[0] ?? null;
  const accent = usableColors[1] ?? null;

  const brandFont = await resolveBrandFont(analysis);
  let titleFont: ResolvedFont = brandFont ?? {
    family: 'Inter',
    style: 'Bold',
    usedFallback: false,
    requestedFamily: 'Inter',
  };
  let bodyFont: ResolvedFont = brandFont ?? {
    family: 'Inter',
    style: 'Regular',
    usedFallback: false,
    requestedFamily: 'Inter',
  };

  if (!brandFont) {
    await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
    await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  } else {
    titleFont = await ensureFontStyle(brandFont, 'Bold');
    bodyFont = await ensureFontStyle(brandFont, 'Regular');
  }

  return {
    brandName: analysis.brandName.trim(),
    summary: analysis.summary.trim(),
    primary,
    accent,
    usableColors,
    brandFont,
    titleFont,
    bodyFont,
    missingNotes: collectMissingNotes(analysis, {
      primary,
      brandFont,
    }),
    toneNotes: cleanList(analysis.toneOfVoice),
    visualNotes: cleanList([
      ...analysis.visualStyle,
      ...(analysis.photographyStyle ?? []),
      ...(analysis.illustrationStyle ?? []),
      ...(analysis.shapes ?? []),
      ...(analysis.buttonStyles ?? []),
      ...(analysis.borderStyles ?? []),
      ...(analysis.iconography ?? []),
      ...(analysis.brandMark ? [`Beeldmerk: ${analysis.brandMark}`] : []),
      ...(analysis.logoVariants ?? []).map(
        (variant) =>
          `Logo “${variant.name}”: ${variant.description}${
            variant.usage ? ` (${variant.usage})` : ''
          }`,
      ),
      ...(analysis.graphicElements ?? []).map(
        (element) =>
          `Grafisch “${element.name}”: ${element.description}${
            element.usage ? ` (${element.usage})` : ''
          }`,
      ),
      ...(analysis.dos ?? []).map((item) => `Do: ${item}`),
      ...(analysis.donts ?? []).map((item) => `Don't: ${item}`),
    ]),
    layoutNotes: cleanList([
      ...analysis.layoutGuidelines,
      ...(analysis.compositionNotes ?? []),
      ...(analysis.whitespaceNotes ?? []),
    ]),
    imageNotes: cleanList([
      ...analysis.imageGuidelines,
      ...(analysis.photographyStyle ?? []),
    ]),
    logoNotes: cleanList([
      ...analysis.logoGuidelines,
      ...(analysis.brandMark ? [`Beeldmerk: ${analysis.brandMark}`] : []),
      ...(analysis.logoVariants ?? []).map(
        (variant) => `${variant.name}: ${variant.description}`,
      ),
    ]),
  };
}

async function resolveBrandFont(
  analysis: BrandAnalysisResult,
): Promise<ResolvedFont | null> {
  const first = analysis.typography.find((entry) => entry.fontFamily.trim());
  if (!first) {
    return null;
  }
  return resolveFont(first.fontFamily, first.weight);
}

function cleanList(items: string[]): string[] {
  return items.map((item) => item.trim()).filter(Boolean);
}

function collectMissingNotes(
  analysis: BrandAnalysisResult,
  resolved: {
    primary: UsableBrandColor | null;
    brandFont: ResolvedFont | null;
  },
): string[] {
  const notes: string[] = [];

  if (!analysis.brandName.trim()) {
    notes.push('Merknaam ontbreekt in de analyse.');
  }
  if (!analysis.summary.trim()) {
    notes.push('Samenvatting ontbreekt in de analyse.');
  }
  if (!resolved.primary) {
    notes.push('Geen bruikbare merkkleuren gevonden.');
  }
  if (analysis.typography.length === 0) {
    notes.push('Geen typografie gevonden in brandbook.');
  } else if (!resolved.brandFont) {
    notes.push('Geen bruikbaar lettertype gevonden.');
  } else if (resolved.brandFont.usedFallback) {
    notes.push(
      `Lettertype "${resolved.brandFont.requestedFamily}" niet beschikbaar in Figma; Inter als technische fallback.`,
    );
  }
  if (cleanList(analysis.toneOfVoice).length === 0) {
    notes.push('Tone of voice ontbreekt.');
  }
  if (cleanList(analysis.visualStyle).length === 0) {
    notes.push('Visual style ontbreekt.');
  }
  if (cleanList(analysis.layoutGuidelines).length === 0) {
    notes.push('Layout guidelines ontbreken.');
  }
  if (cleanList(analysis.imageGuidelines).length === 0) {
    notes.push('Image guidelines ontbreken.');
  }
  if (cleanList(analysis.logoGuidelines).length === 0) {
    notes.push('Logo guidelines ontbreken.');
  }
  for (const item of cleanList(analysis.missingInformation)) {
    notes.push(item);
  }

  return notes;
}
