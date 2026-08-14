/**
 * Shared Social Media plan contracts (plugin ↔ backend).
 * Single source of truth for template type → format → pixel size.
 */

import type { BrandAnalysisResult } from './brand-analysis';

/** Canonical formats for the four Social Media template types. */
export const SOCIAL_GENERATION_FORMATS = {
  instagramPost: 'instagram-feed',
  linkedinPost: 'linkedin-post',
  story: 'instagram-story',
  reel: 'instagram-reel',
} as const;

export type SocialGenerationFormatKey = keyof typeof SOCIAL_GENERATION_FORMATS;

export const SOCIAL_POST_FORMATS = [
  SOCIAL_GENERATION_FORMATS.instagramPost,
  SOCIAL_GENERATION_FORMATS.linkedinPost,
  SOCIAL_GENERATION_FORMATS.story,
  SOCIAL_GENERATION_FORMATS.reel,
  'facebook-post',
  'quote-card',
] as const;

export type SocialPostFormat = (typeof SOCIAL_POST_FORMATS)[number];

/** Feed-style posts (not story/reel). */
export const SOCIAL_POST_FEED_FORMATS = [
  SOCIAL_GENERATION_FORMATS.instagramPost,
  SOCIAL_GENERATION_FORMATS.linkedinPost,
  'facebook-post',
  'quote-card',
] as const;

export type SocialPostFeedFormat = (typeof SOCIAL_POST_FEED_FORMATS)[number];

/** Pixel dimensions per format — update sizes here only. */
export const SOCIAL_FORMAT_SIZES: Record<
  SocialPostFormat,
  { width: number; height: number }
> = {
  [SOCIAL_GENERATION_FORMATS.instagramPost]: { width: 1080, height: 1440 },
  [SOCIAL_GENERATION_FORMATS.linkedinPost]: { width: 1080, height: 1350 },
  [SOCIAL_GENERATION_FORMATS.story]: { width: 1080, height: 1920 },
  [SOCIAL_GENERATION_FORMATS.reel]: { width: 1080, height: 1920 },
  'facebook-post': { width: 1080, height: 1080 },
  'quote-card': { width: 1080, height: 1080 },
};

export const SOCIAL_TEMPLATE_LABELS: Record<SocialGenerationFormatKey, string> = {
  instagramPost: 'Instagram post',
  linkedinPost: 'LinkedIn post',
  story: 'Story',
  reel: 'Reel',
};

/** @deprecated Prefer SOCIAL_POST_FORMATS — kept for older fixtures. */
export const SOCIAL_POST_FORMAT_INSTAGRAM_FEED_PORTRAIT =
  SOCIAL_GENERATION_FORMATS.instagramPost;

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

export const SOCIAL_POST_WIDTH = SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].width;
export const SOCIAL_POST_HEIGHT = SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].height;

export const SOCIAL_MEDIA_MIN_POSTS = 1;
export const SOCIAL_MEDIA_MAX_POSTS = 20;

export const SOCIAL_MEDIA_COUNT_LIMITS = {
  instagramPosts: { min: 0, max: 5 },
  linkedinPosts: { min: 0, max: 5 },
  stories: { min: 0, max: 5 },
  reels: { min: 0, max: 5 },
} as const;

export const SOCIAL_MEDIA_DEFAULT_COUNTS: SocialMediaCounts = {
  instagramPosts: 2,
  linkedinPosts: 0,
  stories: 1,
  reels: 1,
};

export type SocialMediaCounts = {
  instagramPosts: number;
  linkedinPosts: number;
  stories: number;
  reels: number;
};

/** Settings passed from UI → API for Social Media generation. */
export type SocialMediaSettings = {
  counts: SocialMediaCounts;
};

type LegacySocialMediaCounts = {
  posts?: number;
  stories?: number;
  reels?: number;
};

export function totalSocialMediaCount(counts: SocialMediaCounts): number {
  return (
    counts.instagramPosts +
    counts.linkedinPosts +
    counts.stories +
    counts.reels
  );
}

export function normalizeSocialMediaCounts(
  input?: Partial<SocialMediaCounts> & LegacySocialMediaCounts | null,
  legacyPlatform?: unknown,
): SocialMediaCounts {
  if (input && 'posts' in input && !('instagramPosts' in input)) {
    const legacyPosts =
      typeof input.posts === 'number' && Number.isFinite(input.posts)
        ? Math.trunc(input.posts)
        : 0;
    const platform = String(legacyPlatform ?? 'instagram')
      .trim()
      .toLowerCase();
    return normalizeSocialMediaCounts({
      instagramPosts: platform === 'linkedin' ? 0 : legacyPosts,
      linkedinPosts: platform === 'linkedin' ? legacyPosts : 0,
      stories: input.stories,
      reels: input.reels,
    });
  }

  const clamp = (
    value: unknown,
    limits: { min: number; max: number },
  ): number => {
    const parsed =
      typeof value === 'number' && Number.isFinite(value)
        ? Math.trunc(value)
        : limits.min;
    return Math.min(limits.max, Math.max(limits.min, parsed));
  };

  const counts: SocialMediaCounts = {
    instagramPosts: clamp(
      input?.instagramPosts ?? SOCIAL_MEDIA_DEFAULT_COUNTS.instagramPosts,
      SOCIAL_MEDIA_COUNT_LIMITS.instagramPosts,
    ),
    linkedinPosts: clamp(
      input?.linkedinPosts ?? SOCIAL_MEDIA_DEFAULT_COUNTS.linkedinPosts,
      SOCIAL_MEDIA_COUNT_LIMITS.linkedinPosts,
    ),
    stories: clamp(
      input?.stories ?? SOCIAL_MEDIA_DEFAULT_COUNTS.stories,
      SOCIAL_MEDIA_COUNT_LIMITS.stories,
    ),
    reels: clamp(
      input?.reels ?? SOCIAL_MEDIA_DEFAULT_COUNTS.reels,
      SOCIAL_MEDIA_COUNT_LIMITS.reels,
    ),
  };

  if (totalSocialMediaCount(counts) < 1) {
    return { ...SOCIAL_MEDIA_DEFAULT_COUNTS };
  }

  return counts;
}

export function normalizeSocialMediaSettings(
  input?: Partial<SocialMediaSettings> & {
    counts?: Partial<SocialMediaCounts> & LegacySocialMediaCounts;
    platform?: unknown;
  } | null,
): SocialMediaSettings {
  return {
    counts: normalizeSocialMediaCounts(input?.counts, input?.platform),
  };
}

/** Ordered list of formats Claude must return for the requested counts. */
export function buildExpectedSocialFormats(
  settings: SocialMediaSettings | SocialMediaCounts,
): SocialPostFormat[] {
  const counts =
    'counts' in settings
      ? normalizeSocialMediaCounts(settings.counts)
      : normalizeSocialMediaCounts(settings);
  const formats: SocialPostFormat[] = [];

  for (let index = 0; index < counts.instagramPosts; index += 1) {
    formats.push(SOCIAL_GENERATION_FORMATS.instagramPost);
  }
  for (let index = 0; index < counts.linkedinPosts; index += 1) {
    formats.push(SOCIAL_GENERATION_FORMATS.linkedinPost);
  }
  for (let index = 0; index < counts.stories; index += 1) {
    formats.push(SOCIAL_GENERATION_FORMATS.story);
  }
  for (let index = 0; index < counts.reels; index += 1) {
    formats.push(SOCIAL_GENERATION_FORMATS.reel);
  }

  return formats;
}

export function describeSocialFormatSummary(): string {
  return (
    `Instagram post ${formatLabel(SOCIAL_GENERATION_FORMATS.instagramPost)} · ` +
    `LinkedIn post ${formatLabel(SOCIAL_GENERATION_FORMATS.linkedinPost)} · ` +
    `Story ${formatLabel(SOCIAL_GENERATION_FORMATS.story)} · ` +
    `Reel ${formatLabel(SOCIAL_GENERATION_FORMATS.reel)}`
  );
}

export function describeSocialCountsSummary(counts: SocialMediaCounts): string {
  const normalized = normalizeSocialMediaCounts(counts);
  return (
    `${normalized.instagramPosts} Instagram · ${normalized.linkedinPosts} LinkedIn · ` +
    `${normalized.stories} stories · ${normalized.reels} reels`
  );
}

export function isSocialPostFeedFormat(format: SocialPostFormat): format is SocialPostFeedFormat {
  return (SOCIAL_POST_FEED_FORMATS as readonly string[]).includes(format);
}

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
  counts?: SocialMediaCounts;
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
  return SOCIAL_FORMAT_SIZES[format] ?? SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost];
}

export function normalizeSocialPostFormat(value: string): SocialPostFormat {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
  if (normalized === 'instagram-feed-portrait' || normalized === 'instagram-feed') {
    return SOCIAL_GENERATION_FORMATS.instagramPost;
  }
  if (normalized === 'instagram-story' || normalized === 'story') {
    return SOCIAL_GENERATION_FORMATS.story;
  }
  if (normalized === 'instagram-reel' || normalized === 'reel' || normalized === 'reels') {
    return SOCIAL_GENERATION_FORMATS.reel;
  }
  if (normalized === 'linkedin-post' || normalized === 'linkedin') {
    return SOCIAL_GENERATION_FORMATS.linkedinPost;
  }
  if (normalized === 'facebook-post' || normalized === 'facebook') {
    return 'facebook-post';
  }
  if (normalized === 'quote-card' || normalized === 'quote') {
    return 'quote-card';
  }
  return SOCIAL_GENERATION_FORMATS.instagramPost;
}

export function normalizeSocialPostLayoutVariant(value: string): SocialPostLayoutVariant {
  const normalized = value.trim().toLowerCase().replace(/_/g, '-');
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

function formatLabel(format: SocialPostFormat): string {
  const size = SOCIAL_FORMAT_SIZES[format];
  return `${size.width}×${size.height}`;
}
