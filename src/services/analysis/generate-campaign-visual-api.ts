import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type {
  CampaignVisualPack,
  GenerateCampaignVisualSuccessResponse,
} from '../../../shared/campaign-visual';
import { apiUrl } from '../../config';
import { ApiClientError, GENERATION_TIMEOUT_MS, postJson } from '../api/client';

export class CampaignVisualPlanRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'CampaignVisualPlanRequestError';
  }
}

export async function requestCampaignVisualPlan(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<CampaignVisualPack> {
  try {
    return await postJson({
      path: apiUrl('generateCampaignVisual'),
      body: {
        analysis: input.analysis,
        fileName: input.fileName,
      },
      timeoutMs: GENERATION_TIMEOUT_MS,
      fallbackErrorMessage:
        'Meta Campaign kon niet worden bedacht. Probeer het opnieuw.',
      parseResponse: (payload) => {
        const plan = (payload as GenerateCampaignVisualSuccessResponse | null)
          ?.plan;
        if (!plan || typeof plan !== 'object' || !Array.isArray(plan.variants)) {
          throw new CampaignVisualPlanRequestError(
            'De Meta Campaign-generatie gaf een ongeldig antwoord. Probeer het opnieuw.',
          );
        }
        return plan;
      },
    });
  } catch (error) {
    if (error instanceof CampaignVisualPlanRequestError) {
      throw error;
    }
    if (error instanceof ApiClientError) {
      throw new CampaignVisualPlanRequestError(error.message, error.statusCode);
    }
    throw new CampaignVisualPlanRequestError(
      'Meta Campaign kon niet worden bedacht. Probeer het opnieuw.',
    );
  }
}
