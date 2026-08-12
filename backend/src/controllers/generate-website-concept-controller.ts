import type { Request, Response } from 'express';
import { z } from 'zod';
import type { GenerateWebsiteConceptSuccessResponse } from '../../../shared/website-concept-plan.js';
import { brandAnalysisSchema } from '../validation/brand-analysis.js';
import {
  WebsiteConceptError,
  generateWebsiteConceptWithClaude,
} from '../services/claude/generate-website-concept.js';
import { WEBSITE_CONCEPT_USER_ERROR } from '../validation/website-concept.js';

const requestSchema = z.object({
  analysis: brandAnalysisSchema,
  fileName: z.string().trim().optional(),
});

export async function generateWebsiteConceptController(
  req: Request,
  res: Response,
): Promise<void> {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error:
        'Ongeldige aanvraag. Stuur een geldig brandbook-analyseresultaat mee.',
    });
    return;
  }

  try {
    const plan = await generateWebsiteConceptWithClaude({
      analysis: parsed.data.analysis,
      fileName: parsed.data.fileName,
    });

    const body: GenerateWebsiteConceptSuccessResponse = { plan };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof WebsiteConceptError) {
      console.error('Website concept generation failed.', error);
      res.status(error.statusCode).json({ error: WEBSITE_CONCEPT_USER_ERROR });
      return;
    }

    console.error('Unexpected generate-website-concept failure.');
    res.status(500).json({
      error: 'Er ging iets mis tijdens het bedenken van het Website Concept.',
    });
  }
}
