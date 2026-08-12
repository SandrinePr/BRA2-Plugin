import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import type { WebsiteConceptPlan } from '../../../../shared/website-concept-plan.js';
import {
  WEBSITE_CONCEPT_USER_ERROR,
  validateWebsiteConceptPlan,
  websiteConceptToolInputSchema,
} from '../../validation/website-concept.js';
import {
  WEBSITE_CONCEPT_SYSTEM_PROMPT,
  buildWebsiteConceptUserPrompt,
} from './website-concept-prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_website_concept';

export class WebsiteConceptError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'WebsiteConceptError';
  }
}

export async function generateWebsiteConceptWithClaude(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<WebsiteConceptPlan> {
  try {
    return await runClaudeToolPipeline({
      logLabel: 'website-concept',
      system: WEBSITE_CONCEPT_SYSTEM_PROMPT,
      user: buildWebsiteConceptUserPrompt(input),
      toolName: TOOL_NAME,
      toolDescription: 'Submit the structured multi-page website concept plan.',
      toolInputSchema: websiteConceptToolInputSchema,
      maxTokens: 16384,
      validate: validateWebsiteConceptPlan,
      sanitizeValidationErrors: true,
      errors: {
        requestFailed: WEBSITE_CONCEPT_USER_ERROR,
        noToolResult: WEBSITE_CONCEPT_USER_ERROR,
        invalidFormat: WEBSITE_CONCEPT_USER_ERROR,
      },
    });
  } catch (error) {
    if (error instanceof WebsiteConceptError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new WebsiteConceptError(error.message, error.statusCode);
    }
    throw error;
  }
}
