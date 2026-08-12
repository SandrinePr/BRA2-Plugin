/**
 * Shared Social Media plan contracts (plugin ↔ backend).
 * One generation returns a pack of distinct social posts (not website heroes).
 */

import type { BrandAnalysisResult } from './brand-analysis';

export const SOCIAL_POST_FORMATS = [
  'instagram-feed',
  'instagram-story',
  'linkedin-post',
  'facebook-post',
  'quote-card',
] as const;

export type SocialPostFormat = (typeof SOCIAL_POST_FORMATS)[number];

/** @deprecated Prefer SOCIAL_POST_FORMATS — kept for older fixtures. */
export const SOCIAL_POST_FORMAT_INSTAGRAM_FEED_PORTRAIT = 'instagram-feed' as const;

export const SOCIAL_FORMAT_SIZES: Record<
  SocialPostFormat,
  { width: number; height: number }
> = {
  'instagram-feed': { width: 1080, height: 1350 },
  'instagram-story': { width: 1080, height: 1920 },
  'linkedin-post': { width: 1200, height: 1270 },
  'facebook-post': { width: 1080, height: 1080 },
  'quote-card': { width: 1080, height: 1080 },
};

export const SOCIAL_POST_LAYOUT_VARIANTS = [
  'photo-dominant',
  'typography-center',
  'split-vertical',
  'collage',
  'product-focus',
  'text-overlay',
  'quote-focus',
] as const;

export type SocialPostLayoutVariant = (typeof SOCIAL_POST_LAYOUT_VARIANTS)[number];

export const SOCIAL_POST_WIDTH = SOCIAL_FORMAT_SIZES['instagram-feed'].width;
export const SOCIAL_POST_HEIGHT = SOCIAL_FORMAT_SIZES['instagram-feed'].height;

export const SOCIAL_MEDIA_MIN_POSTS = 3;
export const SOCIAL_MEDIA_MAX_POSTS = 5;

export type SocialPostDesignDirection = {
  style: string;
  composition: string;
  imageDirection: string;
  spacingApproach: string;
};

export type SocialPostContent = {
  eyebrow: string;
  heading: string;
  body: string;
  cta: string;
  footerText: string;
};

export type SocialPostPlan = {
  postKey: string;
  postPurpose: string;
  conceptName: string;
  conceptSummary: string;
  format: SocialPostFormat;
  width: number;
  height: number;
  designDirection: SocialPostDesignDirection;
  content: SocialPostContent;
  layoutVariant: SocialPostLayoutVariant;
  backgroundColorReference: string;
  accentColorReference: string;
  textColorReference: string;
  imageBrief: string;
};

export type SocialMediaPack = {
  conceptName: string;
  conceptSummary: string;
  posts: SocialPostPlan[];
  warnings: string[];
  missingInformation: string[];
};

export type GenerateSocialPostRequest = {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: SocialPostFormat;
};

export type GenerateSocialPostSuccessResponse = {
  plan: SocialMediaPack;
};

export type GenerateSocialPostErrorResponse = {
  error: string;
};

export function resolveSocialFormatSize(format: SocialPostFormat): {
  width: number;
  height: number;
} {
  return SOCIAL_FORMAT_SIZES[format] ?? SOCIAL_FORMAT_SIZES['instagram-feed'];
}

export function normalizeSocialPostFormat(value: string): SocialPostFormat {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === 'instagram-feed-portrait' || normalized === 'instagram-feed') {
    return 'instagram-feed';
  }
  if (normalized === 'instagram-story' || normalized === 'story') {
    return 'instagram-story';
  }
  if (normalized === 'linkedin-post' || normalized === 'linkedin') {
    return 'linkedin-post';
  }
  if (normalized === 'facebook-post' || normalized === 'facebook') {
    return 'facebook-post';
  }
  if (normalized === 'quote-card' || normalized === 'quote') {
    return 'quote-card';
  }
  return 'instagram-feed';
}

export function normalizeSocialPostLayoutVariant(value: string): SocialPostLayoutVariant {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
  // Legacy aliases from earlier website-hero-like layouts
  if (
    normalized === 'image-background-overlay' ||
    normalized === 'text-overlay' ||
    normalized === 'photo-dominant'
  ) {
    return normalized === 'photo-dominant' ? 'photo-dominant' : 'text-overlay';
  }
  if (normalized === 'split-image-text' || normalized === 'split-vertical') {
    return 'split-vertical';
  }
  if (normalized === 'text-focused' || normalized === 'typography-center') {
    return 'typography-center';
  }
  if (
    SOCIAL_POST_LAYOUT_VARIANTS.includes(normalized as SocialPostLayoutVariant)
  ) {
    return normalized as SocialPostLayoutVariant;
  }
  return 'photo-dominant';
}
