import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { HomepageConceptPlan } from '../../../shared/homepage-plan';
import { buildAiHomepageFrame } from './ai-homepage/build-ai-homepage';
import { cloneJson } from './ai-homepage/render-context';
import { placeFrameOnPage } from './helpers/place-on-page';
import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';

export type GenerateAiHomepageResult = {
  frameName: string;
  frameId: string;
};

/**
 * Builds one editable AI homepage frame from a validated Claude homepage plan.
 * Safe to call repeatedly with the same JSON — no node refs are cached between runs.
 */
export async function generateAiHomepage(input: {
  plan: HomepageConceptPlan;
  analysis: unknown;
}): Promise<GenerateAiHomepageResult> {
  console.log('[AI Homepage renderer] generateAiHomepage start');

  // Deep-clone at the boundary so prior runs cannot mutate shared UI/store objects.
  const plan = cloneJson(input.plan);
  const analysisRaw = cloneJson(input.analysis);

  console.log('[AI Homepage renderer] FULL PLAN JSON (entry)');
  console.log(JSON.stringify(plan, null, 2));

  if (!plan || typeof plan !== 'object' || !Array.isArray(plan.sections)) {
    throw new GenerationError(
      'Ongeldig homepageplan. Genereer het concept opnieuw.',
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
    built = await buildAiHomepageFrame(plan, analysis);
  } catch (error) {
    if (error instanceof Error && error.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    if (error instanceof GenerationError) {
      throw error;
    }
    const details =
      error instanceof Error
        ? `${error.name}: ${error.message}\n${error.stack ?? ''}`
        : String(error);
    console.log('[AI Homepage renderer] build failed', { details });
    // Surface the real Figma/renderer error — do not hide behind a generic string.
    throw new GenerationError(
      `Het AI-homepageconcept kon niet worden opgebouwd in Figma.\n${details}`,
    );
  }

  try {
    placeFrameOnPage(built.frame);
    let sideX = built.frame.x + built.frame.width + 40;
    const sideY = built.frame.y;

    if (built.notesFrame) {
      figma.currentPage.appendChild(built.notesFrame);
      built.notesFrame.x = sideX;
      built.notesFrame.y = sideY;
      sideX += built.notesFrame.width + 24;
    }

    if (built.debugFrame) {
      // Debug frame must not be parented during build (root has no parent yet).
      figma.currentPage.appendChild(built.debugFrame);
      built.debugFrame.x = sideX;
      built.debugFrame.y = sideY;
    }
  } catch (error) {
    built.frame.remove();
    built.notesFrame?.remove();
    built.debugFrame?.remove();
    const details =
      error instanceof Error
        ? `${error.name}: ${error.message}\n${error.stack ?? ''}`
        : String(error);
    throw new GenerationError(
      `Het Figma-frame kon niet worden geplaatst.\n${details}`,
    );
  }

  console.log('[AI Homepage renderer] placed', {
    frameName: built.frameName,
    frameId: built.frame.id,
    width: built.frame.width,
    height: built.frame.height,
  });

  return {
    frameName: built.frameName,
    frameId: built.frame.id,
  };
}
