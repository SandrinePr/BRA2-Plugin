import type { Request, Response } from 'express';
import { z } from 'zod';
import type { GenerateCampaignVisualSuccessResponse } from '../../../shared/campaign-visual.js';
import { brandAnalysisSchema } from '../validation/brand-analysis.js';
import {
  CampaignVisualError,
  generateCampaignVisualWithClaude,
} from '../services/claude/generate-campaign-visual.js';

const requestSchema = z.object({
  analysis: brandAnalysisSchema,
  fileName: z.string().trim().optional(),
  format: z.string().optional(),
});

export async function generateCampaignVisualController(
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
    const plan = await generateCampaignVisualWithClaude({
      analysis: parsed.data.analysis,
      fileName: parsed.data.fileName,
      format: parsed.data.format,
    });

    const body: GenerateCampaignVisualSuccessResponse = { plan };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof CampaignVisualError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Unexpected generate-campaign-visual failure.');
    res.status(500).json({
      error: 'Er ging iets mis tijdens het bedenken van Meta Campaign.',
    });
  }
}
