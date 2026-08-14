import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type {
  BusinessCardPlan,
  GenerateBusinessCardSuccessResponse,
} from '../../../shared/business-card';
import { apiUrl } from '../../config';
import { ApiClientError, GENERATION_TIMEOUT_MS, postJson } from '../api/client';

export class BusinessCardPlanRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'BusinessCardPlanRequestError';
  }
}

export async function requestBusinessCardPlan(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<BusinessCardPlan> {
  try {
    return await postJson({
      path: apiUrl('generateBusinessCard'),
      body: {
        analysis: input.analysis,
        fileName: input.fileName,
      },
      timeoutMs: GENERATION_TIMEOUT_MS,
      fallbackErrorMessage:
        'Business Card kon niet worden bedacht. Probeer het opnieuw.',
      parseResponse: (payload) => {
        const plan = (payload as GenerateBusinessCardSuccessResponse | null)?.plan;
        if (
          !plan ||
          typeof plan !== 'object' ||
          !plan.front ||
          !plan.back
        ) {
          throw new BusinessCardPlanRequestError(
            'De Business Card-generatie gaf een ongeldig antwoord. Probeer het opnieuw.',
          );
        }
        return plan;
      },
    });
  } catch (error) {
    if (error instanceof BusinessCardPlanRequestError) {
      throw error;
    }
    if (error instanceof ApiClientError) {
      throw new BusinessCardPlanRequestError(error.message, error.statusCode);
    }
    throw new BusinessCardPlanRequestError(
      'Business Card kon niet worden bedacht. Probeer het opnieuw.',
    );
  }
}
