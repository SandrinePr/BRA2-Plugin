import type { Request, Response } from 'express';
import { z } from 'zod';
import type { GenerateBusinessCardSuccessResponse } from '../../../shared/business-card.js';
import { brandAnalysisSchema } from '../validation/brand-analysis.js';
import {
  BusinessCardError,
  generateBusinessCardWithClaude,
} from '../services/claude/generate-business-card.js';

const requestSchema = z.object({
  analysis: brandAnalysisSchema,
  fileName: z.string().trim().optional(),
});

export async function generateBusinessCardController(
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
    const plan = await generateBusinessCardWithClaude({
      analysis: parsed.data.analysis,
      fileName: parsed.data.fileName,
    });

    const body: GenerateBusinessCardSuccessResponse = { plan };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof BusinessCardError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Unexpected generate-business-card failure.');
    res.status(500).json({
      error: 'Er ging iets mis tijdens het bedenken van Business Card.',
    });
  }
}
