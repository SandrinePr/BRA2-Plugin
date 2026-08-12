import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import { buildHomepageConceptFrame } from './homepage/build-homepage-concept';
import { placeFrameOnPage } from './helpers/place-on-page';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';

export type GenerateHomepageConceptResult = {
  frameName: string;
  frameId: string;
};

/**
 * Legacy local single-page homepage builder entry point.
 * The Website Concept UI now uses Claude multi-page generation via generate-website-concept.ts.
 */
export async function generateHomepageConcept(
  rawAnalysis: unknown,
): Promise<GenerateHomepageConceptResult> {
  if (rawAnalysis == null) {
    throw new GenerationError(
      'Geen analyse beschikbaar. Voer eerst een brandbook-analyse uit.',
    );
  }

  let analysis: BrandAnalysisResult;
  try {
    analysis = assertValidBrandAnalysis(rawAnalysis);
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
    built = await buildHomepageConceptFrame(analysis);
  } catch (error) {
    if (error instanceof Error && error.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    console.log('Website Concept generation failed.', {
      name: error instanceof Error ? error.name : 'unknown',
    });
    throw new GenerationError(
      'Het Website Concept kon niet worden aangemaakt. Probeer het opnieuw.',
    );
  }

  try {
    placeFrameOnPage(built.frame);
  } catch {
    built.frame.remove();
    throw new GenerationError(
      'Het Figma-frame kon niet worden geplaatst. Probeer het opnieuw.',
    );
  }

  return {
    frameName: built.frameName,
    frameId: built.frame.id,
  };
}
