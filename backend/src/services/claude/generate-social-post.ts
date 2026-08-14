import type { BrandAnalysisResult } from '../../../../shared/brand-analysis.js';
import type { SocialMediaPack, SocialMediaSettings } from '../../../../shared/social-post.js';
import { normalizeSocialMediaSettings } from '../../../../shared/social-post.js';
import {
  socialPostToolInputSchema,
  validateSocialPostPlan,
} from '../../validation/social-post.js';
import {
  buildSocialPostSystemPrompt,
  buildSocialPostUserPrompt,
} from './social-post-prompt.js';
import { ClaudePipelineError, runClaudeToolPipeline } from './pipeline.js';

const TOOL_NAME = 'submit_social_post';

export class SocialPostError extends ClaudePipelineError {
  constructor(message: string, statusCode = 502) {
    super(message, statusCode);
    this.name = 'SocialPostError';
  }
}

export async function generateSocialPostWithClaude(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  format?: string;
  counts?: SocialMediaSettings['counts'];
}): Promise<SocialMediaPack> {
  const settings = normalizeSocialMediaSettings({ counts: input.counts });

  try {
    return await runClaudeToolPipeline({
      logLabel: 'social-post',
      system: buildSocialPostSystemPrompt(settings),
      user: buildSocialPostUserPrompt({ ...input, counts: settings.counts }),
      toolName: TOOL_NAME,
      toolDescription:
        'Submit a pack of structured organic social media posts (not website heroes).',
      toolInputSchema: socialPostToolInputSchema,
      maxTokens: 8192,
      validate: (toolInput) => validateSocialPostPlan(toolInput, settings),
      errors: {
        requestFailed:
          'Social Media kon niet worden bedacht. Probeer het later opnieuw.',
        noToolResult:
          'De Social Media-generatie gaf geen geldig resultaat terug. Probeer het opnieuw.',
        invalidFormat:
          'Het Social Media-plan had een ongeldig formaat. Probeer het opnieuw.',
      },
    });
  } catch (error) {
    if (error instanceof SocialPostError) {
      throw error;
    }
    if (error instanceof ClaudePipelineError) {
      throw new SocialPostError(error.message, error.statusCode);
    }
    throw error;
  }
}
