import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type {
  GenerateWebsiteConceptSuccessResponse,
  WebsiteConceptPlan,
} from '../../../shared/website-concept-plan';
import { apiUrl } from '../../config';
import { ApiClientError, GENERATION_TIMEOUT_MS, postJson } from '../api/client';

const WEBSITE_CONCEPT_USER_ERROR =
  'De website kon niet worden opgebouwd. Probeer het opnieuw.';

export class WebsiteConceptPlanRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'WebsiteConceptPlanRequestError';
  }
}

export async function requestWebsiteConceptPlan(input: {
  analysis: BrandAnalysisResult;
  fileName?: string;
}): Promise<WebsiteConceptPlan> {
  try {
    return await postJson({
      path: apiUrl('generateWebsiteConcept'),
      body: {
        analysis: input.analysis,
        fileName: input.fileName,
      },
      timeoutMs: GENERATION_TIMEOUT_MS,
      fallbackErrorMessage: WEBSITE_CONCEPT_USER_ERROR,
      parseResponse: (payload) => {
        const plan = (payload as GenerateWebsiteConceptSuccessResponse | null)?.plan;
        if (!plan || typeof plan !== 'object' || !Array.isArray(plan.pages)) {
          throw new WebsiteConceptPlanRequestError(WEBSITE_CONCEPT_USER_ERROR);
        }
        return plan;
      },
    });
  } catch (error) {
    console.error('[Website Concept] plan request failed.', error);
    if (error instanceof WebsiteConceptPlanRequestError) {
      throw new WebsiteConceptPlanRequestError(
        WEBSITE_CONCEPT_USER_ERROR,
        error.statusCode,
      );
    }
    if (error instanceof ApiClientError) {
      throw new WebsiteConceptPlanRequestError(
        WEBSITE_CONCEPT_USER_ERROR,
        error.statusCode,
      );
    }
    throw new WebsiteConceptPlanRequestError(WEBSITE_CONCEPT_USER_ERROR);
  }
}
