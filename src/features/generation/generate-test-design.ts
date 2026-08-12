import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import { buildTestDesignFrame } from './helpers/frame-builder';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';

export type GenerateTestDesignResult = {
  frameName: string;
  frameId: string;
};

/**
 * Creates one editable Brand Guide frame from a validated brand analysis.
 */
export async function generateTestDesign(
  rawAnalysis: unknown,
): Promise<GenerateTestDesignResult> {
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
    built = await buildTestDesignFrame(analysis);
  } catch (error) {
    if (error instanceof Error && error.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    console.log('Test design generation failed.', {
      name: error instanceof Error ? error.name : 'unknown',
    });
    throw new GenerationError(
      'Het Brand Guide kon niet worden aangemaakt. Probeer het opnieuw.',
    );
  }

  try {
    const page = figma.currentPage;
    page.appendChild(built.frame);

    const x = page.selection[0]?.x ?? 0;
    const y = (page.selection[0]?.y ?? 0) + (page.selection[0]?.height ?? 0) + 80;
    built.frame.x = x;
    built.frame.y = y;

    page.selection = [built.frame];
    figma.viewport.scrollAndZoomIntoView([built.frame]);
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

export { GenerationError };
