import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { BusinessCardPlan } from '../../../shared/business-card';
import { buildAndPlaceBusinessCard } from './business-card/build-business-card';
import { cloneJson } from './ai-homepage/render-context';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';

export type GenerateBusinessCardResult = {
  frameName: string;
  frameId: string;
};

/**
 * Builds front and back business card frames from a validated Claude plan.
 */
export async function generateBusinessCard(input: {
  plan: BusinessCardPlan;
  analysis: unknown;
}): Promise<GenerateBusinessCardResult> {
  const plan = cloneJson(input.plan);
  const analysisRaw = cloneJson(input.analysis);

  if (!plan || typeof plan !== 'object' || !plan.front || !plan.back) {
    throw new GenerationError(
      'Ongeldig Business Card-plan. Genereer het concept opnieuw.',
    );
  }

  let analysis: BrandAnalysisResult;
  try {
    analysis = assertValidBrandAnalysis(analysisRaw);
  } catch (error) {
    if (error instanceof GenerationError) {
      throw error;
    }
    throw new GenerationError(
      'Ongeldig analyseresultaat. Voer eerst een brandbook-analyse uit.',
    );
  }

  let built;
  try {
    built = await buildAndPlaceBusinessCard(plan, analysis);
  } catch (error) {
    if (error instanceof Error && error.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    if (error instanceof GenerationError) {
      throw error;
    }
    throw new GenerationError(
      'Business Card kon niet worden opgebouwd in Figma.',
    );
  }

  return {
    frameName: built.frameName,
    frameId: built.frontFrame.id,
  };
}
