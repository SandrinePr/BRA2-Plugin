import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type {
  GenerateHomepageConceptSuccessResponse,
  HomepageConceptPlan,
} from '../../../shared/homepage-plan';
import { apiUrl } from '../../config';
import { ApiClientError, GENERATION_TIMEOUT_MS, postJson } from '../api/client';

export class HomepagePlanRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'HomepagePlanRequestError';
  }
}

export async function requestHomepageConceptPlan(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<HomepageConceptPlan> {
  try {
    return await postJson({
      path: apiUrl('generateHomepageConcept'),
      body: {
        analysis: input.analysis,
        fileName: input.fileName,
      },
      timeoutMs: GENERATION_TIMEOUT_MS,
      fallbackErrorMessage:
        'Het homepageconcept kon niet worden bedacht. Probeer het opnieuw.',
      parseResponse: (payload) => {
        const plan = (payload as GenerateHomepageConceptSuccessResponse | null)
          ?.plan;
        if (!plan || typeof plan !== 'object' || !Array.isArray(plan.sections)) {
          throw new HomepagePlanRequestError(
            'De homepagegeneratie gaf een ongeldig antwoord. Probeer het opnieuw.',
          );
        }
        return plan;
      },
    });
  } catch (error) {
    if (error instanceof HomepagePlanRequestError) {
      throw error;
    }
    if (error instanceof ApiClientError) {
      throw new HomepagePlanRequestError(error.message, error.statusCode);
    }
    throw new HomepagePlanRequestError(
      'Het homepageconcept kon niet worden bedacht. Probeer het opnieuw.',
    );
  }
}
