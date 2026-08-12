import type { AnalyzeBrandbookRequest, BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import {
  MAX_BRANDBOOK_PAGE_IMAGES,
  MAX_PAGE_IMAGE_BASE64_CHARS,
} from '../../../../shared/brand-analysis.js';
import { validateBrandAnalysis, brandAnalysisToolInputSchema } from '../../validation/brand-analysis.js';
import {
  BRANDBOOK_ANALYSIS_SYSTEM_PROMPT,
  buildBrandbookAnalysisUserContent,
} from './prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_brand_analysis';

export class BrandAnalysisError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'BrandAnalysisError';
  }
}

export async function analyzeBrandbookWithClaude(
  input: AnalyzeBrandbookRequest,
): Promise<BrandAnalysisResult> {
  const pageImages = sanitizePageImages(input.pageImages);

  try {
    return await runClaudeToolPipeline({
      logLabel: 'brandbook-analysis',
      system: BRANDBOOK_ANALYSIS_SYSTEM_PROMPT,
      user: buildBrandbookAnalysisUserContent({
        ...input,
        pageImages,
      }),
      toolName: TOOL_NAME,
      toolDescription:
        'Submit the structured visual + textual brand analysis extracted from the brandbook pages and text.',
      toolInputSchema: brandAnalysisToolInputSchema,
      maxTokens: 8192,
      validate: validateBrandAnalysis,
      errors: {
        requestFailed:
          'Anthropic request failed (geen specifieke status beschikbaar).',
        noToolResult:
          'De analyse gaf geen tool_use-resultaat terug. Probeer het opnieuw.',
        invalidFormat: 'JSON parse failed: ongeldig analyseresultaat.',
      },
    });
  } catch (error) {
    if (error instanceof BrandAnalysisError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new BrandAnalysisError(error.message, error.statusCode);
    }
    console.error('Brandbook analysis unexpected exception.', {
      errorName: error instanceof Error ? error.name : 'unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw new BrandAnalysisError(
      `Backend exception: ${
        error instanceof Error ? error.message : 'onbekende fout'
      }`,
      500,
    );
  }
}

function sanitizePageImages(
  pageImages: AnalyzeBrandbookRequest['pageImages'],
): NonNullable<AnalyzeBrandbookRequest['pageImages']> {
  if (!pageImages?.length) {
    return [];
  }

  const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
  const cleaned = [];

  for (const image of pageImages) {
    if (cleaned.length >= MAX_BRANDBOOK_PAGE_IMAGES) {
      break;
    }
    if (
      !image ||
      typeof image.pageNumber !== 'number' ||
      !Number.isInteger(image.pageNumber) ||
      image.pageNumber < 1 ||
      typeof image.data !== 'string' ||
      !image.data.trim() ||
      image.data.length > MAX_PAGE_IMAGE_BASE64_CHARS ||
      !allowed.has(image.mediaType)
    ) {
      continue;
    }

    cleaned.push({
      pageNumber: image.pageNumber,
      mediaType: image.mediaType,
      data: image.data.trim(),
    });
  }

  return cleaned;
}
