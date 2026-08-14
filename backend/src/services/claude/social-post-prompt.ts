/**
 * Central prompt for brand analysis → social media post pack.
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  SOCIAL_FORMAT_SIZES,
  SOCIAL_GENERATION_FORMATS,
  SOCIAL_POST_LAYOUT_VARIANTS,
  buildExpectedSocialFormats,
  describeSocialCountsSummary,
  describeSocialFormatSummary,
  normalizeSocialMediaSettings,
  totalSocialMediaCount,
  type SocialMediaSettings,
} from '../../../../shared/social-post.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export function buildSocialPostSystemPrompt(settings: SocialMediaSettings): string {
  const normalized = normalizeSocialMediaSettings(settings);
  const { counts } = normalized;
  const total = totalSocialMediaCount(counts);

  return `${ART_DIRECTOR_BRIEF}

You create a PACK of exactly ${total} organic social media posts as structured data.
These must look like real Instagram / LinkedIn social posts — NEVER like a website hero or landing page.

Hard constraints:
- Use only information present in the brand analysis.
- Language: ALL visible copy in the brandbook language. Dutch brandbook → Dutch only.
- NEVER use internalNotesToIgnore as marketing copy.
- Do not invent offers, discounts, or fake testimonials.
- Return EXACTLY ${total} posts in "posts" with this format split:
  • ${counts.instagramPosts} Instagram post(s) — format MUST be ${SOCIAL_GENERATION_FORMATS.instagramPost} (${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.instagramPost].height})
  • ${counts.linkedinPosts} LinkedIn post(s) — format MUST be ${SOCIAL_GENERATION_FORMATS.linkedinPost} (${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.linkedinPost].width}×${SOCIAL_FORMAT_SIZES[SOCIAL_GENERATION_FORMATS.linkedinPost].height})
  • ${counts.stories} story/stories — format MUST be ${SOCIAL_GENERATION_FORMATS.story}
  • ${counts.reels} reel(s) — format MUST be ${SOCIAL_GENERATION_FORMATS.reel}
- Each post MUST use a DIFFERENT layoutVariant where possible.
- Allowed layoutVariant: ${SOCIAL_POST_LAYOUT_VARIANTS.join(' | ')}
- Set width/height exactly to the format size:
${Object.entries(SOCIAL_FORMAT_SIZES)
  .filter(([format]) =>
    (
      [
        SOCIAL_GENERATION_FORMATS.instagramPost,
        SOCIAL_GENERATION_FORMATS.linkedinPost,
        SOCIAL_GENERATION_FORMATS.story,
        SOCIAL_GENERATION_FORMATS.reel,
      ] as string[]
    ).includes(format),
  )
  .map(([format, size]) => `  • ${format}: ${size.width}×${size.height}`)
  .join('\n')}
- Color references MUST use exact color names from analysis.colors, or Primary / Secondary / Accent / Background / Surface.
- Typography: match analysis.typography fontFamily names — the Figma builder applies brand fonts.
- Copy: short headline (max ~6 words), optional eyebrow, optional one body line (max ~12 words), subtle optional CTA, footerText empty.
- imageBrief: SHORT label only (2–5 words).
- Return only via submit_social_post.

Expected formats: ${buildExpectedSocialFormats(normalized).join(', ')}.
${describeSocialFormatSummary()}`;
}

/** @deprecated Use buildSocialPostSystemPrompt(settings). */
export const SOCIAL_POST_SYSTEM_PROMPT = buildSocialPostSystemPrompt(
  normalizeSocialMediaSettings(),
);

export function buildSocialPostUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: string;
  counts?: SocialMediaSettings['counts'];
}): string {
  const settings = normalizeSocialMediaSettings({ counts: input.counts });
  const { counts } = settings;
  const total = totalSocialMediaCount(counts);

  const lines = [
    `Design exactly ${total} distinct social templates for this brand.`,
    `Required split: ${describeSocialCountsSummary(counts)}.`,
    describeSocialFormatSummary(),
    'Vary layoutVariant + postPurpose. Never repeat the same composition.',
    'Match brandbook language for every visible word.',
    'Use typography.fontFamily from the analysis — Figma applies those brand fonts and colors.',
    '',
  ];

  if (input.fileName?.trim()) {
    lines.push(`Brandbook file name: ${input.fileName.trim()}`, '');
  }

  lines.push(
    'Brand analysis JSON:',
    '```json',
    JSON.stringify(input.analysis, null, 2),
    '```',
    '',
    'Creative requirements:',
    `- ${counts.instagramPosts}× ${SOCIAL_GENERATION_FORMATS.instagramPost} (Instagram feed).`,
    `- ${counts.linkedinPosts}× ${SOCIAL_GENERATION_FORMATS.linkedinPost} (LinkedIn feed).`,
    `- ${counts.stories}× ${SOCIAL_GENERATION_FORMATS.story}.`,
    `- ${counts.reels}× ${SOCIAL_GENERATION_FORMATS.reel}.`,
    '- backgroundColorReference / accentColorReference / textColorReference: use analysis.colors names or Primary/Secondary/Accent.',
    '- Put gaps in missingInformation; notes in warnings.',
  );

  return lines.join('\n');
}
