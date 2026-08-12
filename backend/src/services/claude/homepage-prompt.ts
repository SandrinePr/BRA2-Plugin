/**
 * Central prompt for brand analysis → structured homepage concept plan.
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export const HOMEPAGE_CONCEPT_SYSTEM_PROMPT = `${ART_DIRECTOR_BRIEF}

You create ONE homepage concept plan as structured data from a validated brandbook analysis.
This is a premium website homepage a senior designer would build in Figma — not a document, not a wireframe.

Hard constraints:
- Use only information present in the brand analysis.
- Treat visual identity as primary creative direction: logoVariants, brandMark, colors, typography, graphicElements, photographyStyle, iconography, compositionNotes, whitespaceNotes, buttonStyles, borderStyles, shapes, illustrationStyle, dos, donts.
- NEVER use text from internalNotesToIgnore as marketing copy, headlines, body, CTAs, or image briefs.
- Do not invent facts, services, results, testimonials, awards, or company claims.
- If business details are missing, write short, confident concept copy (never lorem ipsum) — brand-true in tone.
- Color references must only reuse color names or hex values that already exist in analysis.colors. Never invent hex codes.
- If a color is unknown, leave backgroundColorReference / textColorReference as "".
- Required section types (at least once): header, hero, intro, content, cards, cta, footer.
- You MAY add extra content sections to create editorial rhythm (quote / break / feature / image-led moments). Give each a unique id and a clear role via heading + layoutVariant + backgroundColorReference.
- layoutVariant must be one of the supported values for that section type:
  - hero: text-left-image-right | centered | image-left-text-right
  - cards: three-columns | horizontal-list | featured-first
  - content: text-only | text-image | image-text
  - other section types: "" or a short role label (e.g. quote-band, break-band)
- designDirection must name a clear creative thesis (style, layoutApproach, spacingApproach, imageDirection) — pick ONE distinct direction per generation.
- Headlines: large energy, sharp, brand-specific. Bodies: short. CTAs only when they earn their place.
- imageBrief: composed shot or graphic moment (light, crop, mood) — never "placeholder image".
- Write in the brandbook language when possible (often Dutch).
- Do not output Figma code or implementation details.
- Return results only via the submit_homepage_concept tool.

Homepage composition (avoid text→image→text→image loops):
Shape a story with alternating character, e.g.:
Hero (large) → Editorial / about → Cards → Quote or break band → Feature / image section → CTA → Footer
Each section needs its own character: different background color from the brand palette, different layoutVariant where allowed, different density (tight vs open), different focus (type vs image vs cards).

Forbidden homepage patterns:
- everything on the same pale background
- identical vertical padding energy on every block
- stacked document sections with no rhythm change
- weak hero; timid headlines; empty whitespace slabs`;

export function buildHomepageConceptUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): string {
  const lines = [
    'Study this brand analysis like a full brandbook. Design one exceptional homepage — editorial, premium, human.',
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
    '- Commit to ONE creative variant (examples — invent a brand-true version, do not copy labels literally):',
    '  A) Split hero + editorial + cards + CTA',
    '  B) Full-bleed / image-forward hero + floating emphasis + large quote + CTA',
    '  C) Magazine asymmetry + large photography + featured cards',
    '  D) Minimal luxury — generous space, oversized headlines, few words',
    '  E) Image-first storytelling + dynamic feature section + strong close CTA',
    '- Vary section backgrounds with real brand colors (light / dark / accent beats).',
    '- Alternate left/right and density so the page has rhythm, not a stack of identical blocks.',
    '- Hero must feel large and decisive; intro and content must not repeat the same split habit.',
    '- Navigation labels should feel brand-native.',
    '- Put gaps in missingInformation; cautionary notes in warnings.',
    '- Prefer fewer strong words over long AI paragraphs.',
    '- Before submitting: run the self-critique checklist from the art director brief.',
  );

  return lines.join('\n');
}
