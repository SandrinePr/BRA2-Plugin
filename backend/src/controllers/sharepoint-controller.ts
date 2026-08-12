import type { Request, Response } from 'express';
import { z } from 'zod';
import type { ListSharePointItemsSuccessResponse } from '../../../shared/sharepoint.js';
import {
  isSharePointConfigured,
  requireSharePointConfig,
} from '../config.js';
import {
  downloadSharePointBrandbook,
  listSharePointItems,
  SharePointServiceError,
} from '../services/sharepoint/index.js';
import { sharePointNotConfiguredError } from '../services/sharepoint/errors.js';

const downloadSchema = z.object({
  fileId: z.string().trim().min(1, 'fileId ontbreekt.'),
});

export async function listSharePointItemsController(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    ensureConfigured();
    const sharePointConfig = requireSharePointConfig();
    const folderId =
      typeof req.query.folderId === 'string' ? req.query.folderId : undefined;

    const body: ListSharePointItemsSuccessResponse = await listSharePointItems(
      sharePointConfig,
      folderId,
    );
    res.status(200).json(body);
  } catch (error) {
    respondSharePointError(res, error, 'list');
  }
}

export async function downloadSharePointBrandbookController(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    ensureConfigured();
    const parsed = downloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Ongeldige aanvraag. Stuur een geldige fileId mee.',
      });
      return;
    }

    const sharePointConfig = requireSharePointConfig();
    const file = await downloadSharePointBrandbook(
      sharePointConfig,
      parsed.data.fileId,
    );

    res.status(200);
    res.setHeader('Content-Type', file.mimeType || 'application/pdf');
    res.setHeader('Content-Length', String(file.bytes.byteLength));
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${sanitizeFileName(file.fileName)}"`,
    );
    res.setHeader('X-Brandbook-File-Name', encodeURIComponent(file.fileName));
    res.end(file.bytes);
  } catch (error) {
    respondSharePointError(res, error, 'download');
  }
}

function ensureConfigured(): void {
  if (!isSharePointConfigured()) {
    throw sharePointNotConfiguredError();
  }
}

function respondSharePointError(
  res: Response,
  error: unknown,
  action: 'list' | 'download',
): void {
  if (error instanceof SharePointServiceError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }

  if (
    error instanceof Error &&
    error.message === 'SHAREPOINT_NOT_CONFIGURED'
  ) {
    const mapped = sharePointNotConfiguredError();
    res.status(mapped.statusCode).json({ error: mapped.message });
    return;
  }

  console.error(`Unexpected SharePoint ${action} failure.`);
  res.status(500).json({
    error:
      action === 'list'
        ? 'De SharePoint-mapinhoud kon niet worden opgehaald. Probeer het opnieuw.'
        : 'Het brandbook kon niet worden gedownload. Probeer het opnieuw.',
  });
}

function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\- ()[\]]+/g, '_').slice(0, 180) || 'brandbook.pdf';
}
