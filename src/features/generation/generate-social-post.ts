import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { SocialMediaPack } from '../../../shared/social-post';
import { placeFramesHorizontally } from './helpers/place-frames-on-page';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';
import { buildSocialMediaPackFrames } from './social-post/build-social-post';

export type GenerateSocialPostResult = {
  frameName: string;
  frameId: string;
};

/**
 * Builds a pack of Social Media frames from a validated Claude plan.
 */
export async function generateSocialPost(input: {
  plan: SocialMediaPack;
  analysis: unknown;
}): Promise<GenerateSocialPostResult> {
  if (!input.plan || typeof input.plan !== 'object' || !Array.isArray(input.plan.posts)) {
    throw new GenerationError(
      'Ongeldig Social Media-plan. Genereer het concept opnieuw.',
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

  let built;
  try {
    built = await buildSocialMediaPackFrames(input.plan, analysis);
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
    throw new GenerationError(
      `Social Media kon niet worden opgebouwd in Figma.\n${details}`,
    );
  }

  try {
    placeFramesHorizontally(built.frames);
  } catch {
    for (const frame of built.frames) {
      frame.remove();
    }
    throw new GenerationError(
      'De Social Media-frames konden niet worden geplaatst. Probeer het opnieuw.',
    );
  }

  return {
    frameName: built.frameName,
    frameId: built.frames[0]?.id ?? '',
  };
}
