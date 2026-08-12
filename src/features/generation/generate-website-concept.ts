import type { BrandAnalysisResult } from '../../../shared/brand-analysis';

import type { WebsiteConceptPlan } from '../../../shared/website-concept-plan';

import { pagePlanToHomepagePlan } from '../../../shared/website-concept-plan';

import { buildAiHomepageFrame } from './ai-homepage/build-ai-homepage';

import { cloneJson } from './ai-homepage/render-context';

import { placeFramesHorizontally } from './helpers/place-frames-on-page';

import { GenerationError, assertValidBrandAnalysis } from './helpers/validate-analysis';



export type GenerateWebsiteConceptResult = {

  frameName: string;

  frameId: string;

  pageCount: number;

};



const WEBSITE_CONCEPT_BUILD_ERROR =
  'De website kon niet worden opgebouwd. Probeer het opnieuw.';

function postBuildProgress(current: number, total: number, pageTitle: string): void {

  figma.ui.postMessage({

    type: 'GENERATE_WEBSITE_CONCEPT_PROGRESS',

    current,

    total,

    pageTitle,

  });

}



/**

 * Builds one Figma frame per page from a Claude Website Concept plan.

 * Reuses the AI homepage section renderer per page without modifying Brand Guide.

 */

export async function generateWebsiteConcept(input: {

  plan: WebsiteConceptPlan;

  analysis: unknown;

}): Promise<GenerateWebsiteConceptResult> {

  const plan = cloneJson(input.plan);

  const analysisRaw = cloneJson(input.analysis);



  if (!plan || typeof plan !== 'object' || !Array.isArray(plan.pages) || plan.pages.length === 0) {

    throw new GenerationError(

      'Ongeldig Website Concept-plan. Genereer het concept opnieuw.',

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



  const builtFrames: FrameNode[] = [];

  const frameNames: string[] = [];

  const total = plan.pages.length;



  try {
    for (let index = 0; index < plan.pages.length; index++) {
      const page = plan.pages[index];
      postBuildProgress(index + 1, total, page.pageTitle);

      console.log('[Website Concept] building page', {
        index: index + 1,
        total,
        pageKey: page.pageKey,
        pageTitle: page.pageTitle,
        sectionTypes: page.sections.map((section) => section.type),
        sectionCount: page.sections.length,
      });

      const pagePlan = pagePlanToHomepagePlan(plan, page);
      const built = await buildAiHomepageFrame(pagePlan, analysis, {
        lightweight: true,
      });

      builtFrames.push(built.frame);
      frameNames.push(built.frameName);
    }
  } catch (error) {
    for (const frame of builtFrames) {
      frame.remove();
    }
    const err = error instanceof Error ? error : new Error(String(error));
    console.error('[Website Concept] Figma build failed.', {
      name: err.name,
      message: err.message,
      stack: err.stack,
      builtBeforeFail: builtFrames.length,
      totalPages: total,
    });
    if (err.message === 'FONT_LOAD_FAILED') {
      throw new GenerationError(
        'Benodigde lettertypes konden niet worden geladen. Probeer het opnieuw.',
      );
    }
    throw new GenerationError(WEBSITE_CONCEPT_BUILD_ERROR);
  }



  try {

    placeFramesHorizontally(builtFrames);

  } catch {

    for (const frame of builtFrames) {

      frame.remove();

    }

    throw new GenerationError(

      'De Website Concept-frames konden niet worden geplaatst. Probeer het opnieuw.',

    );

  }



  const summaryName =

    plan.conceptName.trim() ||

    `${frameNames.length} pagina's (${frameNames.join(', ')})`;



  return {

    frameName: summaryName,

    frameId: builtFrames[0]?.id ?? '',

    pageCount: builtFrames.length,

  };

}


