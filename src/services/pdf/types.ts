/**
 * Types for PDF brandbook extraction (text + page thumbnails).
 */

export const PDF_TEXT_PREVIEW_LENGTH = 500;

export type BrandbookPageRender = {
  pageNumber: number;
  mediaType: 'image/jpeg';
  /** Raw base64 JPEG without data-URL prefix. */
  data: string;
  width: number;
  height: number;
};

export type BrandbookPdfExtract = {
  fileName: string;
  pageCount: number;
  text: string;
  characterCount: number;
  preview: string;
  hasText: boolean;
  /** Page thumbnails for Claude vision (may be a sample of all pages). */
  pageImages: BrandbookPageRender[];
};

export class PdfReadError extends Error {
  readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'PdfReadError';
    this.cause = cause;
  }
}
