import type { BrandAnalysisResult } from '../../../shared/brand-analysis.js';

export const minimalBrandAnalysis: BrandAnalysisResult = {
  brandName: 'Acme',
  summary: 'Een heldere B2B-merkidentiteit.',
  colors: [{ name: 'Primary', hex: '#1A1A1A', usage: 'tekst' }],
  typography: [{ fontFamily: 'Inter', weight: '700', usage: 'koppen' }],
  toneOfVoice: ['helder'],
  visualStyle: ['strak'],
  layoutGuidelines: [],
  imageGuidelines: [],
  logoGuidelines: [],
  logoVariants: [],
  brandMark: 'A',
  graphicElements: [],
  photographyStyle: [],
  iconography: [],
  compositionNotes: [],
  whitespaceNotes: [],
  buttonStyles: [],
  borderStyles: [],
  shapes: [],
  illustrationStyle: [],
  dos: [],
  donts: [],
  internalNotesToIgnore: [],
  targetAudience: ['Professionals'],
  missingInformation: [],
};

export function makeHomepageSection(
  type:
    | 'header'
    | 'hero'
    | 'intro'
    | 'cards'
    | 'content'
    | 'cta'
    | 'footer'
    | 'testimonials'
    | 'stats'
    | 'gallery'
    | 'timeline',
  overrides: Record<string, unknown> = {},
) {
  return {
    id: type,
    type,
    eyebrow: '',
    heading: `${type} heading`,
    body: `${type} body`,
    items: [],
    primaryCta: null,
    secondaryCta: null,
    imageBrief: '',
    backgroundColorReference: 'Primary',
    textColorReference: 'Primary',
    layoutVariant: 'default',
    ...overrides,
  };
}

/** Homepage (single-page) fixtures still use empty CTA objects for the older schema. */
export function makeHomepageSectionLegacy(
  type:
    | 'header'
    | 'hero'
    | 'intro'
    | 'cards'
    | 'content'
    | 'cta'
    | 'footer',
  overrides: Record<string, unknown> = {},
) {
  return {
    id: type,
    type,
    eyebrow: '',
    heading: `${type} heading`,
    body: `${type} body`,
    items: [],
    primaryCta: { label: '', target: '' },
    secondaryCta: { label: '', target: '' },
    imageBrief: '',
    backgroundColorReference: 'Primary',
    textColorReference: 'Primary',
    layoutVariant: 'default',
    ...overrides,
  };
}

export function makeValidHomepagePlan(
  overrides: Record<string, unknown> = {},
) {
  return {
    conceptName: 'Homepage concept',
    conceptSummary: 'Samenvatting',
    designDirection: {
      style: 'strak',
      layoutApproach: 'secties',
      spacingApproach: 'ruim',
      imageDirection: 'fotografie',
    },
    navigation: [{ label: 'Home' }],
    sections: [
      makeHomepageSectionLegacy('header'),
      makeHomepageSectionLegacy('hero'),
      makeHomepageSectionLegacy('intro'),
      makeHomepageSectionLegacy('cards'),
      makeHomepageSectionLegacy('content'),
      makeHomepageSectionLegacy('cta'),
      makeHomepageSectionLegacy('footer'),
    ],
    warnings: [],
    missingInformation: [],
    ...overrides,
  };
}

function makeSocialPost(
  index: number,
  overrides: Record<string, unknown> = {},
) {
  const formats = [
    'instagram-feed',
    'instagram-story',
    'linkedin-post',
    'facebook-post',
    'quote-card',
  ] as const;
  const layouts = [
    'photo-dominant',
    'typography-center',
    'split-vertical',
    'quote-focus',
    'product-focus',
  ] as const;
  const format = formats[index % formats.length];
  const sizes: Record<string, { width: number; height: number }> = {
    'instagram-feed': { width: 1080, height: 1440 },
    'instagram-story': { width: 1080, height: 1920 },
    'instagram-reel': { width: 1080, height: 1920 },
    'linkedin-post': { width: 1080, height: 1350 },
    'facebook-post': { width: 1080, height: 1080 },
    'quote-card': { width: 1080, height: 1080 },
  };
  const size = sizes[format];
  return {
    postKey: `post-${index + 1}`,
    postPurpose: 'Engage audience',
    conceptName: `Social post ${index + 1}`,
    conceptSummary: 'Samenvatting',
    format,
    width: size.width,
    height: size.height,
    designDirection: {
      style: 'strak',
      composition: 'centraal',
      imageDirection: 'fotografie',
      spacingApproach: 'ruim',
    },
    content: {
      eyebrow: 'Nieuw',
      heading: 'Titel',
      body: 'Tekst',
      cta: 'Meer info',
      footerText: '',
    },
    layoutVariant: layouts[index % layouts.length],
    backgroundColorReference: 'Primary',
    accentColorReference: 'Primary',
    textColorReference: 'Primary',
    imageBrief: 'Beeld',
    ...overrides,
  };
}

export function makeValidSocialPostPlan(
  overrides: Record<string, unknown> = {},
) {
  return {
    conceptName: 'Social concept',
    conceptSummary: 'Samenvatting',
    posts: [makeSocialPost(0), makeSocialPost(1), makeSocialPost(2)],
    warnings: [],
    missingInformation: [],
    ...overrides,
  };
}

function makeCampaignVariant(
  index: number,
  overrides: Record<string, unknown> = {},
) {
  const key = String.fromCharCode(65 + index);
  const formats = ['feed-ad', 'story-ad', 'display-landscape'] as const;
  const layouts = [
    'copy-left-image-right',
    'centered-offer',
    'full-bleed-cta',
  ] as const;
  const format = formats[index % formats.length];
  const sizes: Record<string, { width: number; height: number }> = {
    'feed-ad': { width: 1080, height: 1080 },
    'story-ad': { width: 1080, height: 1920 },
    'display-landscape': { width: 1200, height: 628 },
  };
  const size = sizes[format];
  return {
    variantKey: key,
    variantLabel: `Variant ${key}`,
    conceptName: `Campagne ${key}`,
    conceptSummary: 'Samenvatting',
    format,
    width: size.width,
    height: size.height,
    designDirection: {
      style: 'strak',
      composition: 'split',
      imageDirection: 'fotografie',
      spacingApproach: 'compact',
    },
    content: {
      eyebrow: 'Campagne',
      heading: 'Titel',
      body: 'Tekst',
      cta: 'Ontdek meer',
      footerText: '',
      hook: 'Hook',
    },
    layoutVariant: layouts[index % layouts.length],
    backgroundColorReference: 'Primary',
    accentColorReference: 'Primary',
    textColorReference: 'Primary',
    imageBrief: 'Beeld',
    ...overrides,
  };
}

export function makeValidCampaignVisualPlan(
  overrides: Record<string, unknown> = {},
) {
  return {
    conceptName: 'Campagne concept',
    conceptSummary: 'Samenvatting',
    campaignAngle: 'Conversie op merkbelofte',
    variants: [
      makeCampaignVariant(0),
      makeCampaignVariant(1),
      makeCampaignVariant(2),
    ],
    warnings: [],
    missingInformation: [],
    ...overrides,
  };
}

function makeWebsitePage(pageKey: string, pageTitle: string, pagePurpose: string) {
  return {
    pageKey,
    pageTitle,
    pagePurpose,
    pageSummary: `${pageTitle} samenvatting`,
    sections: [
      makeHomepageSection('header'),
      makeHomepageSection('hero'),
      makeHomepageSection('content'),
      makeHomepageSection('cta'),
      makeHomepageSection('footer'),
    ],
  };
}

export function makeValidWebsiteConceptPlan(
  overrides: Record<string, unknown> = {},
) {
  return {
    conceptName: 'Website concept',
    conceptSummary: 'Eerste website',
    designDirection: {
      style: 'premium',
      layoutApproach: 'editorial',
      spacingApproach: 'ruim',
      imageDirection: 'fotografie',
    },
    navigation: [
      { label: 'Home' },
      { label: 'Over ons' },
      { label: 'Contact' },
    ],
    pages: [
      makeWebsitePage('home', 'Home', 'Merkbelofte en eerste indruk'),
      makeWebsitePage('about', 'Over ons', 'Vertrouwen en verhaal'),
      makeWebsitePage('contact', 'Contact', 'Contact opnemen'),
    ],
    warnings: [],
    missingInformation: [],
    ...overrides,
  };
}

function makeBusinessCardSide(side: 'front' | 'back') {
  return {
    side,
    layoutVariant: 'classic-left',
    contact: {
      name: side === 'front' ? 'Acme Studio' : '',
      title: side === 'front' ? 'Creative Director' : '',
      company: 'Acme',
      email: side === 'back' ? 'hello@acme.nl' : '',
      phone: side === 'back' ? '+31 20 123 4567' : '',
      website: side === 'back' ? 'acme.nl' : '',
      address: '',
      tagline: side === 'back' ? 'Crafted with care' : '',
    },
    backgroundColorReference: 'Primary',
    textColorReference: 'Primary',
    accentColorReference: 'Accent',
    logoPlacement: 'top',
    imageBrief: '',
    footerNote: '',
  };
}

export function makeValidBusinessCardPlan(
  overrides: Record<string, unknown> = {},
) {
  return {
    conceptName: 'Business card',
    conceptSummary: 'Premium card',
    width: 780,
    height: 450,
    designDirection: {
      style: 'classic',
      composition: 'balanced',
      typographyApproach: 'clear',
      colorApproach: 'brand',
    },
    front: makeBusinessCardSide('front'),
    back: makeBusinessCardSide('back'),
    warnings: [],
    missingInformation: [],
    ...overrides,
  };
}
