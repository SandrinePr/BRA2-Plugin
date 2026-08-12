/**
 * Central prompt for brandbook → structured brand analysis.
 * Visual page evidence is first-class; text is supporting context.
 */

import type {
  AnalyzeBrandbookRequest,
  BrandbookPageImage,
} from '../../../../shared/brand-analysis.js';

export const BRANDBOOK_ANALYSIS_SYSTEM_PROMPT = `You are a senior brand identity analyst and design-systems specialist.
You receive (1) rendered brandbook page images and (2) extracted brandbook text.
Your job is to produce a structured visual + verbal brand identity analysis that a Creative Director can design from.

Priority:
1. Observe the PAGE IMAGES carefully — logos, mark, colors, typography in use, photography, graphic elements, layout, whitespace, buttons, borders, shapes, illustration style, composition rhythm.
2. Use the TEXT as supporting evidence (named fonts/colors, written guidelines, tone of voice, do's & don'ts).
3. Never treat OCR/text alone as sufficient when page images are present.

Rules:
- Visual identity fields must be filled primarily from what you SEE on the pages.
- Extract the FULL color palette visible across pages (primary, secondary, accents, neutrals), with hex when you can reliably read or infer #RRGGBB from swatches or text.
- Describe ALL logo variants and the standalone brand mark / monogram when visible.
- Capture photography style, iconography, graphic motifs, composition, whitespace habits, button/border/shape language, and illustration style — as actionable design direction, not vague adjectives.
- Put written tone of voice and audience from text into the matching fields.
- Collect explicit do's and don'ts when stated or clearly demonstrated.
- Internal / production notes, revision comments, designer meta-instructions, or "notes to self" MUST go into internalNotesToIgnore — NEVER into summary, tone, or guidelines that will drive design copy.
- Do not invent business facts. If a visual detail is unclear, leave the field empty and mention it in missingInformation.
- Prefer concise, factual wording in the brandbook language when possible.
- Return results only via the submit_brand_analysis tool.`;

export function buildBrandbookAnalysisUserPrompt(input: {
  fileName: string;
  pageCount: number;
  text: string;
  pageImageCount: number;
  renderedPageNumbers: number[];
}): string {
  const textBlock = input.text.trim()
    ? [
        'Brandbook text (supporting evidence only — do not ignore the page images):',
        '"""',
        input.text,
        '"""',
      ]
    : [
        'Brandbook text: (empty or unavailable — rely entirely on the page images.)',
      ];

  return [
    'Perform a full visual + textual brandbook analysis.',
    '',
    `File name: ${input.fileName}`,
    `Total PDF pages: ${input.pageCount}`,
    `Page images attached: ${input.pageImageCount}`,
    `Rendered page numbers: ${
      input.renderedPageNumbers.length > 0
        ? input.renderedPageNumbers.join(', ')
        : '(none)'
    }`,
    '',
    'Analyze logos, brand mark, full color palette, typography, graphic elements, photography, iconography, layout/composition, whitespace, buttons, borders, shapes, illustration style, tone of voice, and do’s & don’ts.',
    'Fill every schema field you can justify from images and/or text.',
    'Route internal production notes to internalNotesToIgnore.',
    '',
    ...textBlock,
  ].join('\n');
}

export type BrandbookAnalysisUserContent = Array<
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: {
        type: 'base64';
        media_type: BrandbookPageImage['mediaType'];
        data: string;
      };
    }
>;

export function buildBrandbookAnalysisUserContent(
  input: AnalyzeBrandbookRequest,
): BrandbookAnalysisUserContent {
  const pageImages = input.pageImages ?? [];
  const renderedPageNumbers = pageImages.map((image) => image.pageNumber);

  const content: BrandbookAnalysisUserContent = [
    {
      type: 'text',
      text: buildBrandbookAnalysisUserPrompt({
        fileName: input.fileName,
        pageCount: input.pageCount,
        text: input.text,
        pageImageCount: pageImages.length,
        renderedPageNumbers,
      }),
    },
  ];

  for (const image of pageImages) {
    content.push({
      type: 'text',
      text: `Brandbook page ${image.pageNumber} (visual evidence):`,
    });
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        media_type: image.mediaType,
        data: image.data,
      },
    });
  }

  if (pageImages.length === 0) {
    content.push({
      type: 'text',
      text: 'WARNING: No page images were attached. Analyze from text only and list visual gaps in missingInformation.',
    });
  }

  return content;
}
