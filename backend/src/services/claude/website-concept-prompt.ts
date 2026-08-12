/**
 * Central prompt for brand analysis → multi-page Website Concept plan.
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  WEBSITE_CONCEPT_MAX_PAGES,
  WEBSITE_CONCEPT_MIN_PAGES,
} from '../../../../shared/website-concept-plan.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export const WEBSITE_CONCEPT_SYSTEM_PROMPT = `${ART_DIRECTOR_BRIEF}

You create a multi-page Website Concept as structured data from a validated brandbook analysis.
This is a premium first website for an entire brand — NOT ${WEBSITE_CONCEPT_MAX_PAGES} copies of the same homepage.

Hard constraints:
- Use only information present in the brand analysis.
- Infer the business sector from the analysis (hospitality, retail, SaaS, agency, healthcare, real estate, etc.).
- YOU choose ${WEBSITE_CONCEPT_MIN_PAGES}–${WEBSITE_CONCEPT_MAX_PAGES} pages that fit THIS sector and brand — never a generic default set for every client.
- Every page becomes its own Figma frame — design each as a complete, DISTINCT screen.
- pagePurpose: one clear sentence per page.
- Shared navigation + designDirection keep branding consistent site-wide.
- NEVER use internalNotesToIgnore as marketing copy.
- Do not invent facts, awards, testimonials, or services unsupported by the analysis.
- Color references must only reuse color names or hex from analysis.colors.
- Language: write ALL visible copy (headings, body, CTAs, nav, imageBrief labels) in the brandbook language. If the brandbook is Dutch, every word must be Dutch — never English marketing fluff.
- Each page MUST include header + footer.
- Homepage SHOULD include a hero. Inner pages may open with hero OR intro OR content — vary this.
- Prefer a dedicated cta section near the end of most pages, but CTA copy must fit THAT page's job (not identical site-wide).
- imageBrief MUST be a SHORT visual label only (2–5 words). NEVER write long photography prompts in imageBrief.

CTA rules (primaryCta / secondaryCta):
- OPTIONAL per section — OMIT the field entirely when that section has no button.
- NEVER send null. NEVER send empty strings. NEVER send objects with missing label/target.
- When a CTA object IS present, label and target MUST both be non-empty strings.
- Only sections that need action get buttons (hero, header, cta). intro/cards/content/footer/gallery/timeline usually omit CTAs.
- Different pages → different CTA labels and targets.

Section types you may use:
header | hero | intro | cards | content | cta | footer | testimonials | stats | gallery | timeline

Page structure creativity (CRITICAL — avoid templates):
- Do NOT repeat hero → cards → cta on every page.
- Claude chooses the recipe per page. Examples of distinct recipes:
  • Homepage: large hero (text-over-image or split) + intro + cards + cta
  • Menu/Services: intro + dense cards (masonry or alternating) + soft cta — no hero
  • About: content (story, image-text) + timeline + testimonials + cta
  • Contact: intro + content (hours) + cta — minimal imagery
  • Gallery/Work: gallery + content + cta
  • Cases: featured-first cards + stats + cta
- Rotate layoutVariant aggressively across pages.
- Feel like a real designed website, not a wireframe: varied rhythm, not grey empty slabs.

layoutVariant rules:
  - hero: text-left-image-right | centered | image-left-text-right | full-bleed-image | text-over-image
  - cards: three-columns | horizontal-list | featured-first | masonry | alternating
  - content: text-only | text-image | image-text | full-width-image | split-asymmetric
  - gallery: grid | collage | full-width
  - stats / testimonials / timeline: use layoutVariant "default" or a short descriptive string

Image composition rules:
- Vary left / right / full-width / grid / collage / text-over-image.
- Never use the same image placement on consecutive sections or pages.
- Keep placeholders as short labeled brand-color fields — not giant empty grey slabs.

Return results only via the submit_website_concept tool.

Forbidden:
- Identical section stacks across pages
- Long imageBrief prompts
- English copy for a Dutch brand
- Inner pages that look like a second homepage
- CTA objects with empty/undefined fields
- Wireframe energy (same grey blocks, same stack every page)`;

export function buildWebsiteConceptUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): string {
  const lines = [
    `Design a complete first website (${WEBSITE_CONCEPT_MIN_PAGES}–${WEBSITE_CONCEPT_MAX_PAGES} pages) for this specific brand and sector.`,
    'Infer sector → pick pages → give each page a UNIQUE structure recipe and image composition.',
    'Match brandbook language for all copy (Dutch brandbook → Dutch everything).',
    'Omit CTA fields when a section has no button. Never send incomplete CTA objects.',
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
    '- Homepage: strongest story and dominant hero with a bold layoutVariant.',
    '- Inner pages: task-focused structures that do NOT mirror homepage.',
    '- Mix section types: testimonials, stats, gallery, timeline where they fit the sector.',
    '- imageBrief: short labels only (e.g. "Hero afbeelding", "Interieur").',
    '- Alternate section backgrounds with real brand colors.',
    '- Put gaps in missingInformation; cautionary notes in warnings.',
  );

  return lines.join('\n');
}
