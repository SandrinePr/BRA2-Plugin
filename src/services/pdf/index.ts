import { getDocument } from 'pdfjs-dist';
import { configurePdfjsWorker } from './setup-worker';
import { hasPdfMagicHeader } from './magic';
import { renderPdfPagesForVision } from './render-pages';
import {
  PDF_TEXT_PREVIEW_LENGTH,
  PdfReadError,
  type BrandbookPdfExtract,
} from './types';

export { PDF_TEXT_PREVIEW_LENGTH, PdfReadError, hasPdfMagicHeader };
export { selectPageNumbersForVision } from './render-pages';
export type { BrandbookPdfExtract, BrandbookPageRender } from './types';

type PdfTextItem = {
  str: string;
  hasEOL?: boolean;
};

/**
 * PDF extraction for brandbook analysis (pdf.js).
 *
 * Extracts:
 * 1. Text content (guidelines, tone, named fonts/colors when present)
 * 2. Page JPEG renders for Claude vision (logos, photography, layout)
 *
 * Runs in the plugin UI iframe. SharePoint download path is unchanged.
 */

export async function extractTextFromPdf(file: File): Promise<BrandbookPdfExtract> {
  if (!file || file.size === 0) {
    throw new PdfReadError('Leeg bestand ontvangen. Download of selecteer de PDF opnieuw.');
  }

  if (!isPdfFile(file)) {
    throw new PdfReadError(
      `Ongeldig MIME-type of bestandsnaam (“${file.type || 'onbekend'}”). Kies een PDF-bestand.`,
    );
  }

  configurePdfjsWorker();

  let data: Uint8Array;
  try {
    data = new Uint8Array(await file.arrayBuffer());
  } catch (error) {
    console.log('[PDF] arrayBuffer failed', {
      fileName: file.name,
      byteLength: file.size,
      mimeType: file.type || null,
      step: 'read-array-buffer',
    });
    throw new PdfReadError('Het PDF-bestand kon niet worden ingelezen.', error);
  }

  console.log('[PDF] bytes ready for parser', {
    fileName: file.name,
    byteLength: data.byteLength,
    mimeType: file.type || null,
    startsWithPdfHeader: hasPdfMagicHeader(data),
    step: 'prepare-parser-input',
  });

  if (data.byteLength === 0) {
    throw new PdfReadError('Leeg bestand ontvangen. Download of selecteer de PDF opnieuw.');
  }

  if (!hasPdfMagicHeader(data)) {
    console.log('[PDF] missing %PDF header', {
      fileName: file.name,
      byteLength: data.byteLength,
      head: Array.from(data.slice(0, 8)),
      step: 'validate-magic-header',
    });
    throw new PdfReadError(
      'PDF-parser kon bestand niet openen: de bytes beginnen niet met een geldige PDF-header.',
    );
  }

  // Copy so pdf.js cannot detach/transfer the underlying ArrayBuffer unexpectedly.
  const parserData = data.slice();

  let pdf;
  try {
    pdf = await getDocument({
      data: parserData,
      useSystemFonts: true,
      useWorkerFetch: false,
      useWasm: false,
      disableFontFace: true,
      verbosity: 0,
    }).promise;
  } catch (error) {
    console.log('[PDF] getDocument failed', {
      fileName: file.name,
      byteLength: data.byteLength,
      mimeType: file.type || null,
      step: 'pdfjs-get-document',
      errorName: error instanceof Error ? error.name : 'unknown',
    });
    throw new PdfReadError(
      'PDF-parser kon bestand niet openen. Controleer of het een geldige PDF is.',
      error,
    );
  }

  try {
    const pageCount = pdf.numPages;
    const pageTexts: string[] = [];

    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pageTexts.push(textContentToString(content.items));
    }

    const text = normalizeExtractedText(pageTexts.join('\n\n'));
    const characterCount = text.length;
    const hasText = characterCount > 0;
    const pageImages = await renderPdfPagesForVision(pdf);

    console.log('[PDF] extract ok', {
      fileName: file.name,
      pageCount,
      characterCount,
      hasText,
      pageImageCount: pageImages.length,
      step: 'extract-text-and-pages',
    });

    if (!hasText && pageImages.length === 0) {
      throw new PdfReadError(
        'Deze PDF bevat geen uitleesbare tekst en pagina’s konden niet worden gerenderd.',
      );
    }

    return {
      fileName: file.name,
      pageCount,
      text,
      characterCount,
      preview: hasText ? text.slice(0, PDF_TEXT_PREVIEW_LENGTH) : '',
      hasText,
      pageImages,
    };
  } catch (error) {
    if (error instanceof PdfReadError) {
      throw error;
    }
    console.log('[PDF] extract failed', {
      fileName: file.name,
      step: 'extract-text-and-pages',
      errorName: error instanceof Error ? error.name : 'unknown',
    });
    throw new PdfReadError(
      'De brandbookinhoud kon niet uit de PDF worden gehaald. Probeer een ander bestand.',
      error,
    );
  } finally {
    try {
      await pdf.cleanup();
      await pdf.loadingTask.destroy();
    } catch {
      // Ignore cleanup failures after a successful or failed extract.
    }
  }
}

function isPdfFile(file: File): boolean {
  const byType =
    file.type === 'application/pdf' ||
    file.type === 'application/octet-stream' ||
    file.type === '';
  const byName = file.name.toLowerCase().endsWith('.pdf');
  return byName && byType;
}

function textContentToString(items: Array<unknown>): string {
  const parts: string[] = [];

  for (const item of items) {
    if (!isTextItem(item)) {
      continue;
    }

    parts.push(item.str);
    if (item.hasEOL) {
      parts.push('\n');
    } else {
      parts.push(' ');
    }
  }

  return parts.join('');
}

function isTextItem(value: unknown): value is PdfTextItem {
  return (
    !!value &&
    typeof value === 'object' &&
    'str' in value &&
    typeof (value as PdfTextItem).str === 'string'
  );
}

function normalizeExtractedText(value: string): string {
  return value
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
