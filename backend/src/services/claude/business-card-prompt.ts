/**
 * Central prompt for brand analysis → print-ready business card (front + back).
 */

import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  BUSINESS_CARD_HEIGHT,
  BUSINESS_CARD_WIDTH,
} from '../../../../shared/business-card.js';
import { ART_DIRECTOR_BRIEF } from './art-director-brief.js';

export const BUSINESS_CARD_SYSTEM_PROMPT = `${ART_DIRECTOR_BRIEF}

You create ONE professional print-ready business card as structured data from a validated brandbook analysis.
Each side becomes its own Figma frame at ${BUSINESS_CARD_WIDTH}×${BUSINESS_CARD_HEIGHT}px (landscape card).

Hard constraints:
- Use only information present in the brand analysis.
- Never invent people, emails, phone numbers, or addresses. Unknown fields stay "" — the renderer shows placeholders.
- NEVER use internalNotesToIgnore as visible copy.
- Color references must only reuse color names or hex from analysis.colors.
- Language: brandbook language for tagline/footerNote (Dutch brandbook → Dutch).
- designDirection.style MUST be one creative direction: Minimal | Luxury | Hospitality | Modern | Elegant | Corporate (adapt to brand).
- layoutVariant:
  • Front: classic-left | centered-minimal | split-brand
  • Back: prefer split-brand or centered-minimal for a strong brand moment
- Front contact should include company from analysis; name/title empty if unknown.
- Back: NOT a second contact sheet — brand expression:
  • large brand/company mark
  • optional monogram from brandMark
  • tagline or short brand quote in footerNote (max 8 words)
  • strong color field using brand palette
- imageBrief: short label only if needed (e.g. "Patroon", "Merkteken") — usually "".
- width ${BUSINESS_CARD_WIDTH}, height ${BUSINESS_CARD_HEIGHT}.
- Return only via submit_business_card.

Print standard:
- Tight professional grid, balanced margins, no empty canvas feeling.
- Clear hierarchy. Brand colors and typography from the brandbook.
- Feels designed by a senior brand designer for print.`;

export function buildBusinessCardUserPrompt(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): string {
  const lines = [
    'Design one professional business card (front + back) a client would approve for print.',
    'Pick a creative direction (Minimal / Luxury / Hospitality / Modern / Elegant / Corporate) that fits this brand.',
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
    '- Front: logo + identity + contact hierarchy (empty personal fields stay "").',
    '- Back: bold brand moment — not empty, not a duplicate front.',
    '- Use brand colors, type roles, and tone from the analysis.',
    '- Put unknown facts in missingInformation.',
  );

  return lines.join('\n');
}
