import type { Request, Response } from 'express';
import { z } from 'zod';
import type { GenerateHomepageConceptSuccessResponse } from '../../../shared/homepage-plan.js';
import { brandAnalysisSchema } from '../validation/brand-analysis.js';
import {
  HomepageConceptError,
  generateHomepageConceptWithClaude,
} from '../services/claude/generate-homepage-concept.js';

const requestSchema = z.object({
  analysis: brandAnalysisSchema,
  fileName: z.string().trim().optional(),
});

export async function generateHomepageConceptController(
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
    const plan = await generateHomepageConceptWithClaude({
      analysis: parsed.data.analysis,
      fileName: parsed.data.fileName,
    });

    const body: GenerateHomepageConceptSuccessResponse = { plan };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof HomepageConceptError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Unexpected generate-homepage-concept failure.');
    res.status(500).json({
      error: 'Er ging iets mis tijdens het bedenken van het homepageconcept.',
    });
  }
}
