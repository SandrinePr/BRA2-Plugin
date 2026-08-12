import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import type { HomepageConceptPlan } from '../../../../shared/homepage-plan.js';
import {
  homepageConceptToolInputSchema,
  validateHomepageConceptPlan,
} from '../../validation/homepage-plan.js';
import {
  HOMEPAGE_CONCEPT_SYSTEM_PROMPT,
  buildHomepageConceptUserPrompt,
} from './homepage-prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_homepage_concept';

export class HomepageConceptError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'HomepageConceptError';
  }
}

export async function generateHomepageConceptWithClaude(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<HomepageConceptPlan> {
  try {
    return await runClaudeToolPipeline({
      logLabel: 'homepage',
      system: HOMEPAGE_CONCEPT_SYSTEM_PROMPT,
      user: buildHomepageConceptUserPrompt(input),
      toolName: TOOL_NAME,
      toolDescription: 'Submit the structured homepage concept plan.',
      toolInputSchema: homepageConceptToolInputSchema,
      maxTokens: 8192,
      validate: validateHomepageConceptPlan,
      errors: {
        requestFailed:
          'Het homepageconcept kon niet worden bedacht. Probeer het later opnieuw.',
        noToolResult:
          'De homepagegeneratie gaf geen geldig resultaat terug. Probeer het opnieuw.',
        invalidFormat:
          'Het homepageplan had een ongeldig formaat. Probeer het opnieuw.',
      },
    });
  } catch (error) {
    if (error instanceof HomepageConceptError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new HomepageConceptError(error.message, error.statusCode);
    }
    throw error;
  }
}
