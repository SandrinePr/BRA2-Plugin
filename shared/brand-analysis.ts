/**
 * Shared brandbook analysis contracts (plugin ↔ backend).
 */

export const MAX_BRANDBOOK_TEXT_LENGTH = 80_000;

/** Max page thumbnails sent to Claude for visual analysis. */
export const MAX_BRANDBOOK_PAGE_IMAGES = 18;

/** Soft cap per JPEG base64 payload (~1.2 MB decoded). */
export const MAX_PAGE_IMAGE_BASE64_CHARS = 1_600_000;

export type BrandbookPageImageMediaType = 'image/jpeg' | 'image/png' | 'image/webp';

export type BrandbookPageImage = {
  pageNumber: number;
  mediaType: BrandbookPageImageMediaType;
  /** Raw base64 without data-URL prefix. */
  data: string;
};

export type AnalyzeBrandbookRequest = {
  fileName: string;
  pageCount: number;
  text: string;
  /** Optional page renders for vision analysis (primary visual signal). */
  pageImages?: BrandbookPageImage[];
};

export type BrandColor = {
  name: string;
  hex: string;
  usage: string;
};

export type BrandTypography = {
  fontFamily: string;
  weight: string;
  usage: string;
};

export type BrandLogoVariant = {
  name: string;
  description: string;
  usage: string;
};

export type BrandGraphicElement = {
  name: string;
  description: string;
  usage: string;
};

/**
 * Structured brand identity from text + visual page analysis.
 * Visual fields are first-class; text alone is not enough.
 */
export type BrandAnalysisResult = {
  brandName: string;
  summary: string;
  colors: BrandColor[];
  typography: BrandTypography[];
  toneOfVoice: string[];
  visualStyle: string[];
  layoutGuidelines: string[];
  imageGuidelines: string[];
  logoGuidelines: string[];
  /** Named logo lockups / wordmarks observed or described. */
  logoVariants: BrandLogoVariant[];
  /** Standalone mark / monogram (e.g. lettermark “B”). */
  brandMark: string;
  graphicElements: BrandGraphicElement[];
  photographyStyle: string[];
  iconography: string[];
  compositionNotes: string[];
  whitespaceNotes: string[];
  buttonStyles: string[];
  borderStyles: string[];
  shapes: string[];
  illustrationStyle: string[];
  dos: string[];
  donts: string[];
  /**
   * Internal production notes, revision comments, or meta text from the
   * brandbook that must NEVER appear as copy in generated designs.
   */
  internalNotesToIgnore: string[];
  targetAudience: string[];
  missingInformation: string[];
};

export type AnalyzeBrandbookSuccessResponse = {
  analysis: BrandAnalysisResult;
};

export type AnalyzeBrandbookErrorResponse = {
  error: string;
};
