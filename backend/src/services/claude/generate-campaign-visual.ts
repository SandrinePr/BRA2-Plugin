import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import type { CampaignVisualPack } from '../../../../shared/campaign-visual.js';
import {
  campaignVisualToolInputSchema,
  validateCampaignVisualPlan,
} from '../../validation/campaign-visual.js';
import {
  CAMPAIGN_VISUAL_SYSTEM_PROMPT,
  buildCampaignVisualUserPrompt,
} from './campaign-visual-prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_campaign_visual';

export class CampaignVisualError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'CampaignVisualError';
  }
}

export async function generateCampaignVisualWithClaude(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: string;
}): Promise<CampaignVisualPack> {
  try {
    return await runClaudeToolPipeline({
      logLabel: 'campaign-visual',
      system: CAMPAIGN_VISUAL_SYSTEM_PROMPT,
      user: buildCampaignVisualUserPrompt(input),
      toolName: TOOL_NAME,
      toolDescription:
        'Submit a Meta paid ad campaign with variants A/B/C (not website heroes).',
      toolInputSchema: campaignVisualToolInputSchema,
      maxTokens: 8192,
      validate: validateCampaignVisualPlan,
      errors: {
        requestFailed:
          'Meta Campaign kon niet worden bedacht. Probeer het later opnieuw.',
        noToolResult:
          'De Meta Campaign-generatie gaf geen geldig resultaat terug. Probeer het opnieuw.',
        invalidFormat:
          'Het Meta Campaign-plan had een ongeldig formaat. Probeer het opnieuw.',
      },
    });
  } catch (error) {
    if (error instanceof CampaignVisualError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new CampaignVisualError(error.message, error.statusCode);
    }
    throw error;
  }
}
