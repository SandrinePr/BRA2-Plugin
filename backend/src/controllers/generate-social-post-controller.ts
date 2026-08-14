import type { Request, Response } from 'express';
import { z } from 'zod';
import type { GenerateSocialPostSuccessResponse } from '../../../shared/social-post.js';
import { brandAnalysisSchema } from '../validation/brand-analysis.js';
import {
  SocialPostError,
  generateSocialPostWithClaude,
} from '../services/claude/generate-social-post.js';

const requestSchema = z.object({
  analysis: brandAnalysisSchema,
  fileName: z.string().trim().optional(),
  format: z.string().optional(),
  counts: z
    .object({
      instagramPosts: z.number().int().min(0).max(5),
      linkedinPosts: z.number().int().min(0).max(5),
      stories: z.number().int().min(0).max(5),
      reels: z.number().int().min(0).max(5),
    })
    .optional(),
});

export async function generateSocialPostController(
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
    const plan = await generateSocialPostWithClaude({
      analysis: parsed.data.analysis,
      fileName: parsed.data.fileName,
      format: parsed.data.format,
      counts: parsed.data.counts,
    });

    const body: GenerateSocialPostSuccessResponse = { plan };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof SocialPostError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Unexpected generate-social-post failure.');
    res.status(500).json({
      error: 'Er ging iets mis tijdens het bedenken van Social Media.',
    });
  }
}
