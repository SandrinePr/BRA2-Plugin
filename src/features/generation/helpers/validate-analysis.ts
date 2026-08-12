import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';

export class GenerationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GenerationError';
  }
}

/**
 * Normalize analysis for generation (fills new visual fields if missing).
 */
export function assertValidBrandAnalysis(value: unknown): BrandAnalysisResult {
  if (!value || typeof value !== 'object') {
    throw new GenerationError(
      'Ongeldig analyseresultaat. Voer eerst een brandbook-analyse uit.',
    );
  }

  const analysis = value as BrandAnalysisResult;
  const requiredArrays: Array<keyof BrandAnalysisResult> = [
    'colors',
    'typography',
    'toneOfVoice',
    'visualStyle',
    'layoutGuidelines',
    'imageGuidelines',
    'logoGuidelines',
    'targetAudience',
    'missingInformation',
  ];

  if (
    typeof analysis.brandName !== 'string' ||
    typeof analysis.summary !== 'string'
  ) {
    throw new GenerationError(
      'Ongeldig analyseresultaat. Voer eerst een brandbook-analyse uit.',
    );
  }

  for (const key of requiredArrays) {
    if (!Array.isArray(analysis[key])) {
      throw new GenerationError(
        'Ongeldig analyseresultaat. Voer eerst een brandbook-analyse uit.',
      );
    }
  }

  return {
    ...analysis,
    brandMark: typeof analysis.brandMark === 'string' ? analysis.brandMark : '',
    logoVariants: Array.isArray(analysis.logoVariants) ? analysis.logoVariants : [],
    graphicElements: Array.isArray(analysis.graphicElements)
      ? analysis.graphicElements
      : [],
    photographyStyle: Array.isArray(analysis.photographyStyle)
      ? analysis.photographyStyle
      : [],
    iconography: Array.isArray(analysis.iconography) ? analysis.iconography : [],
    compositionNotes: Array.isArray(analysis.compositionNotes)
      ? analysis.compositionNotes
      : [],
    whitespaceNotes: Array.isArray(analysis.whitespaceNotes)
      ? analysis.whitespaceNotes
      : [],
    buttonStyles: Array.isArray(analysis.buttonStyles) ? analysis.buttonStyles : [],
    borderStyles: Array.isArray(analysis.borderStyles) ? analysis.borderStyles : [],
    shapes: Array.isArray(analysis.shapes) ? analysis.shapes : [],
    illustrationStyle: Array.isArray(analysis.illustrationStyle)
      ? analysis.illustrationStyle
      : [],
    dos: Array.isArray(analysis.dos) ? analysis.dos : [],
    donts: Array.isArray(analysis.donts) ? analysis.donts : [],
    internalNotesToIgnore: Array.isArray(analysis.internalNotesToIgnore)
      ? analysis.internalNotesToIgnore
      : [],
  };
}
