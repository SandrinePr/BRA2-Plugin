import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import type { BusinessCardPlan } from '../../../../shared/business-card.js';
import {
  businessCardToolInputSchema,
  validateBusinessCardPlan,
} from '../../validation/business-card.js';
import {
  BUSINESS_CARD_SYSTEM_PROMPT,
  buildBusinessCardUserPrompt,
} from './business-card-prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_business_card';

export class BusinessCardError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'BusinessCardError';
  }
}

export async function generateBusinessCardWithClaude(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<BusinessCardPlan> {
  try {
    return await runClaudeToolPipeline({
      logLabel: 'business-card',
      system: BUSINESS_CARD_SYSTEM_PROMPT,
      user: buildBusinessCardUserPrompt(input),
      toolName: TOOL_NAME,
      toolDescription: 'Submit the structured business card concept (front and back).',
      toolInputSchema: businessCardToolInputSchema,
      maxTokens: 4096,
      validate: validateBusinessCardPlan,
      errors: {
        requestFailed:
          'Business Card kon niet worden bedacht. Probeer het later opnieuw.',
        noToolResult:
          'De Business Card-generatie gaf geen geldig resultaat terug. Probeer het opnieuw.',
        invalidFormat:
          'Het Business Card-plan had een ongeldig formaat. Probeer het opnieuw.',
      },
    });
  } catch (error) {
    if (error instanceof BusinessCardError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new BusinessCardError(error.message, error.statusCode);
    }
    throw error;
  }
}
