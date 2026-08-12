import type { Request, Response } from 'express';
import { z } from 'zod';
import type { AnalyzeBrandbookSuccessResponse } from '../../../shared/brand-analysis.js';
import {
  MAX_BRANDBOOK_PAGE_IMAGES,
  MAX_PAGE_IMAGE_BASE64_CHARS,
} from '../../../shared/brand-analysis.js';
import { config } from '../config.js';
import {
  analyzeBrandbookWithClaude,
  BrandAnalysisError,
} from '../services/claude/analyze-brandbook.js';

const pageImageSchema = z.object({
  pageNumber: z.number().int().positive(),
  mediaType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  data: z.string().min(1).max(MAX_PAGE_IMAGE_BASE64_CHARS),
});

const requestSchema = z.object({
  fileName: z.string().trim().min(1, 'Bestandsnaam ontbreekt.'),
  pageCount: z.number().int().positive('Aantal pagina\'s is ongeldig.'),
  text: z.string(),
  pageImages: z.array(pageImageSchema).max(MAX_BRANDBOOK_PAGE_IMAGES).optional(),
});

export async function analyzeBrandbookController(
  req: Request,
  res: Response,
): Promise<void> {
  const parsed = requestSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error:
        'Ongeldige aanvraag. Stuur bestandsnaam, aantal pagina\'s, tekst en/of pagina-afbeeldingen mee.',
    });
    return;
  }

  const { fileName, pageCount, text, pageImages } = parsed.data;
  const trimmedText = text.trim();
  const images = pageImages ?? [];

  if (!trimmedText && images.length === 0) {
    res.status(400).json({
      error:
        'De brandbookaanvraag bevat geen tekst en geen pagina-afbeeldingen. Analyse is niet mogelijk.',
    });
    return;
  }

  if (trimmedText.length > config.maxBrandbookTextLength) {
    res.status(413).json({
      error: `De brandbooktekst is te groot (maximaal ${config.maxBrandbookTextLength.toLocaleString('nl-NL')} tekens). Gebruik een korter document of splits het bestand.`,
    });
    return;
  }

  console.log('[analyze-brandbook] request accepted', {
    fileName,
    pageCount,
    textLength: trimmedText.length,
    pageImageCount: images.length,
    renderedPages: images.map((image) => image.pageNumber),
  });

  try {
    const analysis = await analyzeBrandbookWithClaude({
      fileName,
      pageCount,
      text: trimmedText,
      pageImages: images,
    });

    const body: AnalyzeBrandbookSuccessResponse = { analysis };
    res.status(200).json(body);
  } catch (error) {
    if (error instanceof BrandAnalysisError) {
      console.error('analyze-brandbook BrandAnalysisError', {
        statusCode: error.statusCode,
        message: error.message,
        stack: error.stack,
      });
      res.status(error.statusCode).json({ error: error.message });
      return;
    }

    console.error('Unexpected analyze-brandbook failure.', {
      errorName: error instanceof Error ? error.name : 'unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    res.status(500).json({
      error: `Backend exception: ${
        error instanceof Error ? error.message : 'onbekende fout'
      }`,
    });
  }
}
