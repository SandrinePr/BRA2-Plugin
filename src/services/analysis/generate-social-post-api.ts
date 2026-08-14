import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type {
  GenerateSocialPostSuccessResponse,
  SocialMediaPack,
  SocialMediaSettings,
} from '../../../shared/social-post';
import { apiUrl } from '../../config';
import { ApiClientError, GENERATION_TIMEOUT_MS, postJson } from '../api/client';

export class SocialPostPlanRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'SocialPostPlanRequestError';
  }
}

export async function requestSocialPostPlan(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
  settings?: SocialMediaSettings;
}): Promise<SocialMediaPack> {
  const settings = input.settings;
  try {
    return await postJson({
      path: apiUrl('generateSocialPost'),
      body: {
        analysis: input.analysis,
        fileName: input.fileName,
        counts: settings?.counts,
      },
      timeoutMs: GENERATION_TIMEOUT_MS,
      fallbackErrorMessage:
        'Social Media kon niet worden bedacht. Probeer het opnieuw.',
      parseResponse: (payload) => {
        const plan = (payload as GenerateSocialPostSuccessResponse | null)?.plan;
        if (!plan || typeof plan !== 'object' || !Array.isArray(plan.posts)) {
          throw new SocialPostPlanRequestError(
            'De Social Media-generatie gaf een ongeldig antwoord. Probeer het opnieuw.',
          );
        }
        return plan;
      },
    });
  } catch (error) {
    if (error instanceof SocialPostPlanRequestError) {
      throw error;
    }
    if (error instanceof ApiClientError) {
      throw new SocialPostPlanRequestError(error.message, error.statusCode);
    }
    throw new SocialPostPlanRequestError(
      'Social Media kon niet worden bedacht. Probeer het opnieuw.',
    );
  }
}
