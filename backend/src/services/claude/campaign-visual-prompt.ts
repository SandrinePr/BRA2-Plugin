/**
 * Central prompt for brand analysis → Meta paid ad campaign pack (variants A/B/C).
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  CAMPAIGN_FORMAT_SIZES,
  CAMPAIGN_MAX_VARIANTS,
  CAMPAIGN_MIN_VARIANTS,
  CAMPAIGN_VISUAL_FORMATS,
  CAMPAIGN_VISUAL_LAYOUT_VARIANTS,
} from '../../../../shared/campaign-visual.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export const CAMPAIGN_VISUAL_SYSTEM_PROMPT = `${ART_DIRECTOR_BRIEF}

You create a Meta (Facebook/Instagram) PAID AD CAMPAIGN with exactly ${CAMPAIGN_MIN_VARIANTS} variants (A/B/C) as structured data.
These are conversion ads — NOT organic social posts, NOT website heroes, NOT landing-page sections.

Hard constraints:
- Use only information present in the brand analysis.
- Language: ALL visible copy in the brandbook language. Dutch brandbook → Dutch only.
- NEVER use internalNotesToIgnore as visible copy.
- Do not invent prices/discounts — sell the brand promise / experience if no offer exists.
- Return exactly ${CAMPAIGN_MIN_VARIANTS} items in "variants" (max ${CAMPAIGN_MAX_VARIANTS}).
- variantKey: "A", "B", "C". variantLabel: "Variant A", etc.
- Each variant MUST differ in: headline, hook, CTA wording, layoutVariant, and preferably format.
- Allowed formats: ${CAMPAIGN_VISUAL_FORMATS.join(' | ')}
- Allowed layoutVariant: ${CAMPAIGN_VISUAL_LAYOUT_VARIANTS.join(' | ')}
- Set width/height exactly to the format size:
${Object.entries(CAMPAIGN_FORMAT_SIZES)
  .map(([format, size]) => `  • ${format}: ${size.width}×${size.height}`)
  .join('\n')}
- Ad copy structure per variant:
  - hook = scroll-stopping first line / angle
  - eyebrow = short USP or category
  - heading = benefit-driven ad headline
  - body = one short supporting line OR empty
  - cta = REQUIRED action (e.g. "Reserveer nu", "Ontdek meer", "Vraag offerte")
  - footerText MUST be empty
- imageBrief: SHORT label only (2–5 words).
- campaignAngle: one sentence describing the overall campaign idea.
- Color references only from analysis.colors.
- Return only via submit_campaign_visual.

Ad creative standard:
- Clear commercial hierarchy: hook → headline → CTA → visual.
- Feels paid and conversion-focused.
- Forbidden: website hero stacks, organic soft lifestyle posts without CTA, identical variants.`;

export function buildCampaignVisualUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: string;
}): string {
  const lines = [
    `Design a Meta paid campaign with ${CAMPAIGN_MIN_VARIANTS} distinct ad variants (A/B/C).`,
    'Different hooks, headlines, CTAs, and layouts — same brand, different angles.',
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
    '- Required CTA on every variant.',
    '- Mix formats when useful (feed + story + landscape).',
    '- Headline = commercial benefit, not brand essay.',
    '- imageBrief: short label only.',
    '- Put gaps in missingInformation; notes in warnings.',
  );

  return lines.join('\n');
}
