import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import {
  MAX_BRANDBOOK_PAGE_IMAGES,
  MAX_PAGE_IMAGE_BASE64_CHARS,
} from '../../../shared/brand-analysis';
import { PdfReadError, type BrandbookPageRender } from './types';

const TARGET_PAGE_WIDTH_PX = 1280;
const JPEG_QUALITY = 0.72;

/**
 * Pick which pages to render when the brandbook is longer than the vision cap.
 * Prefer cover/front matter and closing pages; sample the middle evenly.
 */
export function selectPageNumbersForVision(
  pageCount: number,
  maxPages: number = MAX_BRANDBOOK_PAGE_IMAGES,
): number[] {
  if (pageCount <= 0) {
    return [];
  }
  if (pageCount <= maxPages) {
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  }

  const selected = new Set<number>();
  const frontCount = Math.min(4, pageCount);
  for (let page = 1; page <= frontCount; page += 1) {
    selected.add(page);
  }
  const backCount = Math.min(2, pageCount);
  for (let offset = 0; offset < backCount; offset += 1) {
    selected.add(pageCount - offset);
  }

  const remainingSlots = maxPages - selected.size;
  if (remainingSlots > 0) {
    for (let i = 1; i <= remainingSlots; i += 1) {
      const ratio = i / (remainingSlots + 1);
      const page = Math.round(1 + ratio * (pageCount - 1));
      selected.add(Math.max(1, Math.min(pageCount, page)));
    }
  }

  for (let page = 1; page <= pageCount && selected.size < maxPages; page += 1) {
    selected.add(page);
  }

  return [...selected].sort((a, b) => a - b);
}

/**
 * Render selected PDF pages to JPEG thumbnails for Claude vision.
 */
export async function renderPdfPagesForVision(
  pdf: PDFDocumentProxy,
  options?: { maxPages?: number },
): Promise<BrandbookPageRender[]> {
  const pageNumbers = selectPageNumbersForVision(
    pdf.numPages,
    options?.maxPages ?? MAX_BRANDBOOK_PAGE_IMAGES,
  );
  const renders: BrandbookPageRender[] = [];

  for (const pageNumber of pageNumbers) {
    try {
      const page = await pdf.getPage(pageNumber);
      const render = await renderPageToJpeg(page, pageNumber);
      if (render) {
        renders.push(render);
      }
    } catch (error) {
      console.log('[PDF] page render failed', {
        pageNumber,
        step: 'render-page',
        errorName: error instanceof Error ? error.name : 'unknown',
      });
    }
  }

  console.log('[PDF] page renders ready', {
    pageCount: pdf.numPages,
    renderedCount: renders.length,
    pageNumbers: renders.map((item) => item.pageNumber),
    totalBase64Chars: renders.reduce((sum, item) => sum + item.data.length, 0),
    step: 'render-pages',
  });

  return renders;
}

async function renderPageToJpeg(
  page: PDFPageProxy,
  pageNumber: number,
): Promise<BrandbookPageRender | null> {
  const baseViewport = page.getViewport({ scale: 1 });
  const scale = Math.min(2, TARGET_PAGE_WIDTH_PX / Math.max(baseViewport.width, 1));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const context = canvas.getContext('2d', { alpha: false });
  if (!context) {
    throw new PdfReadError('Canvas context niet beschikbaar voor PDF-pagina-render.');
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvasContext: context,
    viewport,
    canvas,
  }).promise;

  let quality = JPEG_QUALITY;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  let data = stripDataUrlPrefix(dataUrl);

  while (data.length > MAX_PAGE_IMAGE_BASE64_CHARS && quality > 0.4) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
    data = stripDataUrlPrefix(dataUrl);
  }

  if (!data || data.length > MAX_PAGE_IMAGE_BASE64_CHARS) {
    console.log('[PDF] page render skipped (too large)', {
      pageNumber,
      base64Chars: data.length,
      step: 'render-page-size',
    });
    return null;
  }

  return {
    pageNumber,
    mediaType: 'image/jpeg',
    data,
    width: canvas.width,
    height: canvas.height,
  };
}

function stripDataUrlPrefix(dataUrl: string): string {
  const marker = 'base64,';
  const index = dataUrl.indexOf(marker);
  return index >= 0 ? dataUrl.slice(index + marker.length) : dataUrl;
}
