import type { Tool } from '@anthropic-ai/sdk/resources/messages';
import { z } from 'zod';
import type { SocialMediaPack, SocialMediaSettings, SocialPostPlan } from '../../../shared/social-post.js';
import {
  SOCIAL_FORMAT_SIZES,
  SOCIAL_MEDIA_MAX_POSTS,
  SOCIAL_MEDIA_MIN_POSTS,
  SOCIAL_POST_FORMATS,
  SOCIAL_POST_LAYOUT_VARIANTS,
  buildExpectedSocialFormats,
  normalizeSocialMediaSettings,
  normalizeSocialPostFormat,
  normalizeSocialPostLayoutVariant,
  resolveSocialFormatSize,
  totalSocialMediaCount,
} from '../../../shared/social-post.js';

const postSchema = z.object({
  postKey: z.string(),
  postPurpose: z.string(),
  conceptName: z.string(),
  conceptSummary: z.string(),
  format: z.enum(SOCIAL_POST_FORMATS),
  width: z.number(),
  height: z.number(),
  designDirection: z.object({
    style: z.string(),
    composition: z.string(),
    imageDirection: z.string(),
    spacingApproach: z.string(),
  }),
  content: z.object({
    eyebrow: z.string(),
    heading: z.string(),
    body: z.string(),
    cta: z.string(),
    footerText: z.string(),
  }),
  layoutVariant: z.enum(SOCIAL_POST_LAYOUT_VARIANTS),
  backgroundColorReference: z.string(),
  accentColorReference: z.string(),
  textColorReference: z.string(),
  imageBrief: z.string(),
});

export const socialMediaPackSchema = z.object({
  conceptName: z.string(),
  conceptSummary: z.string(),
  posts: z
    .array(postSchema)
    .min(SOCIAL_MEDIA_MIN_POSTS)
    .max(SOCIAL_MEDIA_MAX_POSTS),
  warnings: z.array(z.string()),
  missingInformation: z.array(z.string()),
});

export function validateSocialPostPlan(
  value: unknown,
  settingsInput?: SocialMediaSettings,
): SocialMediaPack {
  const settings = settingsInput ? normalizeSocialMediaSettings(settingsInput) : null;
  const counts = settings?.counts ?? null;
  const expectedTotal = counts ? totalSocialMediaCount(counts) : null;

  if (!value || typeof value !== 'object') {
    return socialMediaPackSchema.parse(value);
  }

  const root = value as Record<string, unknown>;
  // Backward-compat: single-post payloads wrap into a pack.
  const postsRaw = Array.isArray(root.posts)
    ? root.posts
    : root.content
      ? [root]
      : [];

  const posts = postsRaw.map((raw, index) => {
    const post =
      raw && typeof raw === 'object'
        ? (raw as Record<string, unknown>)
        : {};
    const format = normalizeSocialPostFormat(String(post.format ?? ''));
    const size = resolveSocialFormatSize(format);
    const content =
      post.content && typeof post.content === 'object'
        ? (post.content as Record<string, unknown>)
        : {};
    const design =
      post.designDirection && typeof post.designDirection === 'object'
        ? (post.designDirection as Record<string, unknown>)
        : {};

    return {
      postKey: String(post.postKey ?? `post-${index + 1}`),
      postPurpose: String(post.postPurpose ?? 'Social post'),
      conceptName: String(post.conceptName ?? root.conceptName ?? `Post ${index + 1}`),
      conceptSummary: String(post.conceptSummary ?? ''),
      format,
      width: size.width,
      height: size.height,
      designDirection: {
        style: String(design.style ?? 'social'),
        composition: String(design.composition ?? 'feed'),
        imageDirection: String(design.imageDirection ?? 'fotografie'),
        spacingApproach: String(design.spacingApproach ?? 'compact'),
      },
      content: {
        eyebrow: String(content.eyebrow ?? ''),
        heading: String(content.heading ?? ''),
        body: String(content.body ?? ''),
        cta: String(content.cta ?? ''),
        footerText: '',
      },
      layoutVariant: normalizeSocialPostLayoutVariant(
        String(post.layoutVariant ?? ''),
      ),
      backgroundColorReference: String(post.backgroundColorReference ?? 'Primary'),
      accentColorReference: String(post.accentColorReference ?? 'Accent'),
      textColorReference: String(post.textColorReference ?? 'Primary'),
      imageBrief: String(post.imageBrief ?? ''),
    };
  });

  const pack = socialMediaPackSchema.parse({
    conceptName: String(root.conceptName ?? 'Social Media'),
    conceptSummary: String(root.conceptSummary ?? ''),
    posts,
    warnings: Array.isArray(root.warnings)
      ? root.warnings.map(String)
      : [],
    missingInformation: Array.isArray(root.missingInformation)
      ? root.missingInformation.map(String)
      : [],
  });

  if (settings && expectedTotal != null) {
    assertSocialMediaPack(pack.posts, settings, expectedTotal);
  }

  return pack;
}

function assertSocialMediaPack(
  posts: SocialPostPlan[],
  settings: SocialMediaSettings,
  expectedTotal: number,
): void {
  if (posts.length !== expectedTotal) {
    throw new Error(
      `Social pack heeft ${posts.length} items; verwacht ${expectedTotal}.`,
    );
  }

  const { counts } = settings;
  const instagramCount = posts.filter(
    (post) => post.format === 'instagram-feed',
  ).length;
  const linkedinCount = posts.filter(
    (post) => post.format === 'linkedin-post',
  ).length;
  const storyCount = posts.filter((post) => post.format === 'instagram-story').length;
  const reelCount = posts.filter((post) => post.format === 'instagram-reel').length;

  if (
    instagramCount !== counts.instagramPosts ||
    linkedinCount !== counts.linkedinPosts ||
    storyCount !== counts.stories ||
    reelCount !== counts.reels
  ) {
    throw new Error(
      `Verkeerde format-verdeling: ${instagramCount} Instagram, ${linkedinCount} LinkedIn, ${storyCount} story, ${reelCount} reel — verwacht ${counts.instagramPosts}/${counts.linkedinPosts}/${counts.stories}/${counts.reels}.`,
    );
  }

  const expectedFormats = buildExpectedSocialFormats(settings).sort().join(',');
  const actualFormats = posts.map((post) => post.format).sort().join(',');
  if (expectedFormats !== actualFormats) {
    throw new Error(
      `Format-lijst komt niet overeen. Verwacht: ${expectedFormats}. Ontvangen: ${actualFormats}.`,
    );
  }

  for (const post of posts) {
    const size = resolveSocialFormatSize(post.format);
    if (post.width !== size.width || post.height !== size.height) {
      throw new Error(
        `Formaat ${post.format} moet ${size.width}×${size.height} zijn, niet ${post.width}×${post.height}.`,
      );
    }
  }
}

const postToolSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'postKey',
    'postPurpose',
    'conceptName',
    'conceptSummary',
    'format',
    'width',
    'height',
    'designDirection',
    'content',
    'layoutVariant',
    'backgroundColorReference',
    'accentColorReference',
    'textColorReference',
    'imageBrief',
  ],
  properties: {
    postKey: { type: 'string' },
    postPurpose: { type: 'string' },
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    format: { type: 'string', enum: [...SOCIAL_POST_FORMATS] },
    width: { type: 'number' },
    height: { type: 'number' },
    designDirection: {
      type: 'object',
      additionalProperties: false,
      required: ['style', 'composition', 'imageDirection', 'spacingApproach'],
      properties: {
        style: { type: 'string' },
        composition: { type: 'string' },
        imageDirection: { type: 'string' },
        spacingApproach: { type: 'string' },
      },
    },
    content: {
      type: 'object',
      additionalProperties: false,
      required: ['eyebrow', 'heading', 'body', 'cta', 'footerText'],
      properties: {
        eyebrow: { type: 'string' },
        heading: { type: 'string' },
        body: { type: 'string' },
        cta: { type: 'string' },
        footerText: { type: 'string' },
      },
    },
    layoutVariant: {
      type: 'string',
      enum: [...SOCIAL_POST_LAYOUT_VARIANTS],
    },
    backgroundColorReference: { type: 'string' },
    accentColorReference: { type: 'string' },
    textColorReference: { type: 'string' },
    imageBrief: { type: 'string' },
  },
} as const;

export const socialPostToolInputSchema: Tool.InputSchema = {
  type: 'object',
  additionalProperties: false,
  required: [
    'conceptName',
    'conceptSummary',
    'posts',
    'warnings',
    'missingInformation',
  ],
  properties: {
    conceptName: { type: 'string' },
    conceptSummary: { type: 'string' },
    posts: {
      type: 'array',
      minItems: SOCIAL_MEDIA_MIN_POSTS,
      maxItems: SOCIAL_MEDIA_MAX_POSTS,
      items: postToolSchema,
    },
    warnings: { type: 'array', items: { type: 'string' } },
    missingInformation: { type: 'array', items: { type: 'string' } },
  },
};

// Re-export sizes for prompts that still import from validation.
export { SOCIAL_FORMAT_SIZES };
