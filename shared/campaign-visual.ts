/**
 * Shared Meta Campaign plan contracts (plugin ↔ backend).
 * One generation returns multiple ad variants (A/B/C) — conversion-focused, not websites.
 */

import type { BrandAnalysisResult } from './brand-analysis';

export const CAMPAIGN_VISUAL_FORMATS = [
  'feed-ad',
  'story-ad',
  'display-landscape',
  'carousel-card',
  'lead-ad',
] as const;

export type CampaignVisualFormat = (typeof CAMPAIGN_VISUAL_FORMATS)[number];

/** @deprecated Prefer CAMPAIGN_VISUAL_FORMATS */
export const CAMPAIGN_VISUAL_FORMAT_DISPLAY_LANDSCAPE = 'display-landscape' as const;

export const CAMPAIGN_FORMAT_SIZES: Record<
  CampaignVisualFormat,
  { width: number; height: number }
> = {
  'feed-ad': { width: 1080, height: 1080 },
  'story-ad': { width: 1080, height: 1920 },
  'display-landscape': { width: 1200, height: 628 },
  'carousel-card': { width: 1080, height: 1080 },
  'lead-ad': { width: 1200, height: 628 },
};

export const CAMPAIGN_VISUAL_LAYOUT_VARIANTS = [
  'copy-left-image-right',
  'centered-offer',
  'full-bleed-cta',
  'product-hero',
  'urgency-banner',
] as const;

export type CampaignVisualLayoutVariant =
  (typeof CAMPAIGN_VISUAL_LAYOUT_VARIANTS)[number];

export const CAMPAIGN_VISUAL_WIDTH = CAMPAIGN_FORMAT_SIZES['display-landscape'].width;
export const CAMPAIGN_VISUAL_HEIGHT =
  CAMPAIGN_FORMAT_SIZES['display-landscape'].height;

export const CAMPAIGN_MIN_VARIANTS = 3;
export const CAMPAIGN_MAX_VARIANTS = 3;

export type CampaignVisualDesignDirection = {
  style: string;
  composition: string;
  imageDirection: string;
  spacingApproach: string;
};

export type CampaignVisualContent = {
  eyebrow: string;
  heading: string;
  body: string;
  cta: string;
  footerText: string;
  hook: string;
};

export type CampaignVisualPlan = {
  variantKey: string;
  variantLabel: string;
  conceptName: string;
  conceptSummary: string;
  format: CampaignVisualFormat;
  width: number;
  height: number;
  designDirection: CampaignVisualDesignDirection;
  content: CampaignVisualContent;
  layoutVariant: CampaignVisualLayoutVariant;
  backgroundColorReference: string;
  accentColorReference: string;
  textColorReference: string;
  imageBrief: string;
};

export type CampaignVisualPack = {
  conceptName: string;
  conceptSummary: string;
  campaignAngle: string;
  variants: CampaignVisualPlan[];
  warnings: string[];
  missingInformation: string[];
};

export type GenerateCampaignVisualRequest = {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: CampaignVisualFormat;
};

export type GenerateCampaignVisualSuccessResponse = {
  plan: CampaignVisualPack;
};

export type GenerateCampaignVisualErrorResponse = {
  error: string;
};

export function resolveCampaignFormatSize(format: CampaignVisualFormat): {
  width: number;
  height: number;
} {
  return (
    CAMPAIGN_FORMAT_SIZES[format] ?? CAMPAIGN_FORMAT_SIZES['display-landscape']
  );
}

export function normalizeCampaignVisualFormat(value: string): CampaignVisualFormat {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === 'feed-ad' || normalized === 'feed') return 'feed-ad';
  if (normalized === 'story-ad' || normalized === 'story') return 'story-ad';
  if (normalized === 'display-landscape' || normalized === 'display') {
    return 'display-landscape';
  }
  if (normalized === 'carousel-card' || normalized === 'carousel') {
    return 'carousel-card';
  }
  if (normalized === 'lead-ad' || normalized === 'lead' || normalized === 'conversion') {
    return 'lead-ad';
  }
  return 'feed-ad';
}

export function normalizeCampaignVisualLayoutVariant(
  value: string,
): CampaignVisualLayoutVariant {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === 'centered-message' || normalized === 'centered-offer') {
    return 'centered-offer';
  }
  if (normalized === 'full-image-overlay' || normalized === 'full-bleed-cta') {
    return 'full-bleed-cta';
  }
  if (
    CAMPAIGN_VISUAL_LAYOUT_VARIANTS.includes(
      normalized as CampaignVisualLayoutVariant,
    )
  ) {
    return normalized as CampaignVisualLayoutVariant;
  }
  return 'copy-left-image-right';
}
