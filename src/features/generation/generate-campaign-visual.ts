import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { CampaignVisualPack } from '../../../shared/campaign-visual';
import { buildCampaignVisualPackFrames } from './campaign-visual/build-campaign-visual';
import { placeFramesHorizontally } from './helpers/place-frames-on-page';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';

export type GenerateCampaignVisualResult = {
  frameName: string;
  frameId: string;
};

/**
 * Builds Meta Campaign ad variant frames from a validated Claude pack.
 */
export async function generateCampaignVisual(input: {
  plan: CampaignVisualPack;
  analysis: unknown;
}): Promise<GenerateCampaignVisualResult> {
  if (
    !input.plan ||
    typeof input.plan !== 'object' ||
    !Array.isArray(input.plan.variants)
  ) {
    throw new GenerationError(
      'Ongeldig Meta Campaign-plan. Genereer het concept opnieuw.',
    );
  }

  let analysis: BrandAnalysisResult;
  try {
    analysis = assertValidBrandAnalysis(input.analysis);
  } catch (error) {
    if (error instanceof GenerationError) {
      throw error;
    }
    throw new GenerationError(
      'Ongeldig analyseresultaat. Voer eerst een brandbook-analyse uit.',
    );
  }

  console.log('[Meta Campaign] build start', {
    variantCount: input.plan.variants.length,
    variants: input.plan.variants.map((v) => ({
      key: v.variantKey,
      layout: v.layoutVariant,
      format: v.format,
    })),
  });

  let built;
  try {
    built = await buildCampaignVisualPackFrames(input.plan, analysis);
  } catch (error) {
    if (error instanceof Error && error.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    const details =
      error instanceof Error
        ? `${error.name}: ${error.message}\n${error.stack ?? ''}`
        : String(error);
    console.log('[Meta Campaign] build failed', { details });
    throw new GenerationError(
      `Meta Campaign kon niet worden opgebouwd in Figma.\n${details}`,
    );
  }

  try {
    placeFramesHorizontally(built.frames);
  } catch {
    for (const frame of built.frames) {
      frame.remove();
    }
    throw new GenerationError(
      'De Meta Campaign-frames konden niet worden geplaatst. Probeer het opnieuw.',
    );
  }

  return {
    frameName: built.frameName,
    frameId: built.frames[0]?.id ?? '',
  };
}
