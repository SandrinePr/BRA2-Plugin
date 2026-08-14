import type {
  AnalyzeBrandbookRequest,
  AnalyzeBrandbookSuccessResponse,
  BrandAnalysisResult,
} from '../../../shared/brand-analysis';
import { apiUrl } from '../../config';
import {
  ApiClientError,
  BRANDBOOK_ANALYSIS_TIMEOUT_MS,
  postJson,
} from '../api/client';

export class BrandAnalysisRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'BrandAnalysisRequestError';
  }
}

/**
 * Calls the backend brandbook analysis endpoint.
 * The Anthropic API key never enters the plugin.
 */
export async function requestBrandbookAnalysis(
  input: AnalyzeBrandbookRequest,
): Promise<BrandAnalysisResult> {
  try {
    return await postJson({
      path: apiUrl('analyzeBrandbook'),
      body: input,
      timeoutMs: BRANDBOOK_ANALYSIS_TIMEOUT_MS,
      fallbackErrorMessage: 'De analyse-aanvraag is mislukt zonder foutmelding.',
      mapStatusMessage: (status, payload) => {
        if (status === 413) {
          const fromBody =
            payload &&
            typeof payload === 'object' &&
            'error' in payload &&
            typeof (payload as { error?: unknown }).error === 'string'
              ? (payload as { error: string }).error
              : null;
          return fromBody ?? 'Prompt exceeds context window / tekst te groot.';
        }
        return null;
      },
      parseResponse: (payload) => {
        const analysis = (payload as AnalyzeBrandbookSuccessResponse | null)
          ?.analysis;
        if (!analysis || typeof analysis !== 'object') {
          throw new BrandAnalysisRequestError(
            'JSON parse failed: analyseantwoord mist “analysis”.',
          );
        }
        return analysis;
      },
    });
  } catch (error) {
    if (error instanceof BrandAnalysisRequestError) {
      throw error;
    }
    if (error instanceof ApiClientError) {
      throw new BrandAnalysisRequestError(error.message, error.statusCode);
    }
    throw new BrandAnalysisRequestError(
      `Backend exception: ${
        error instanceof Error ? error.message : 'onbekende fout'
      }`,
    );
  }
}
