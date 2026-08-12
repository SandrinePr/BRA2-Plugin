/**
 * Central prompt for brand analysis → social media post pack.
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  SOCIAL_FORMAT_SIZES,
  SOCIAL_MEDIA_MAX_POSTS,
  SOCIAL_MEDIA_MIN_POSTS,
  SOCIAL_POST_FORMATS,
  SOCIAL_POST_LAYOUT_VARIANTS,
} from '../../../../shared/social-post.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export const SOCIAL_POST_SYSTEM_PROMPT = `${ART_DIRECTOR_BRIEF}

You create a PACK of ${SOCIAL_MEDIA_MIN_POSTS}–${SOCIAL_MEDIA_MAX_POSTS} organic social media posts as structured data.
These must look like real Instagram / LinkedIn / Facebook posts — NEVER like a website hero, landing page, or Meta paid ad.

Hard constraints:
- Use only information present in the brand analysis.
- Language: ALL visible copy in the brandbook language. Dutch brandbook → Dutch only.
- NEVER use internalNotesToIgnore as marketing copy.
- Do not invent offers, discounts, or fake testimonials.
- Return ${SOCIAL_MEDIA_MIN_POSTS}–${SOCIAL_MEDIA_MAX_POSTS} posts in "posts". Each post MUST use a DIFFERENT format and DIFFERENT layoutVariant.
- Allowed formats: ${SOCIAL_POST_FORMATS.join(' | ')}
- Allowed layoutVariant: ${SOCIAL_POST_LAYOUT_VARIANTS.join(' | ')}
- Set width/height exactly to the format size:
${Object.entries(SOCIAL_FORMAT_SIZES)
  .map(([format, size]) => `  • ${format}: ${size.width}×${size.height}`)
  .join('\n')}
- Copy rules for a real social post:
  - short headline (max ~6 words)
  - optional tiny eyebrow
  - optional one short body line (max ~12 words)
  - CTA optional and subtle — not a website "Reserveer nu" banner energy unless the post purpose needs it
  - footerText MUST be empty
- imageBrief: SHORT label only (2–5 words). Never website phrases like "Signature Dish Hero".
- Color references only from analysis.colors.
- Return only via submit_social_post.

Post types to mix (pick what fits the brand):
promo | event | product | testimonial | lifestyle | behind-the-scenes | quote | launch | seasonal

Social creative standard:
- Feed-safe margins. Photo or typography as the star — not a webpage stack.
- Each post must feel designed by a social designer, not a web designer.
- Forbidden: website hero layouts, large page CTAs, nav-like chrome, "page section" energy.`;

export function buildSocialPostUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: string;
}): string {
  const lines = [
    `Design ${SOCIAL_MEDIA_MIN_POSTS}–${SOCIAL_MEDIA_MAX_POSTS} distinct organic social posts for this brand.`,
    'Vary format + layoutVariant + postPurpose. Never repeat the same composition.',
    'Match brandbook language for every visible word.',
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
    '- At least one photo-dominant post and one typography/quote post.',
    '- Include a story format when it fits the brand.',
    '- Headlines short and scroll-stopping.',
    '- imageBrief: short social labels only.',
    '- Put gaps in missingInformation; notes in warnings.',
  );

  return lines.join('\n');
}
