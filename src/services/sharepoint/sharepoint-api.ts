import type {
  ListSharePointItemsSuccessResponse,
  SharePointBreadcrumbItem,
  SharePointItem,
} from '../../../shared/sharepoint';
import { apiUrl } from '../../config';
import { ApiClientError, getJson, postBinary } from '../api/client';

export class SharePointRequestError extends ApiClientError {
  constructor(message: string, statusCode?: number) {
    super(message, statusCode);
    this.name = 'SharePointRequestError';
  }
}

export type SharePointFolderListing = ListSharePointItemsSuccessResponse;

/**
 * Lists folders + PDFs in the root or a subfolder via our backend.
 */
export async function listSharePointItems(
  folderId?: string,
): Promise<SharePointFolderListing> {
  try {
    const query =
      folderId && folderId.trim()
        ? `?folderId=${encodeURIComponent(folderId.trim())}`
        : '';

    return await getJson({
      path: `${apiUrl('sharePointItems')}${query}`,
      fallbackErrorMessage:
        'De SharePoint-mapinhoud kon niet worden opgehaald. Probeer het opnieuw.',
      parseResponse: (payload) => {
        const body = payload as ListSharePointItemsSuccessResponse | null;
        if (
          !body ||
          !body.folder ||
          typeof body.folder.id !== 'string' ||
          typeof body.folder.name !== 'string' ||
          !Array.isArray(body.items)
        ) {
          throw new SharePointRequestError(
            'De SharePoint-lijst gaf een ongeldig antwoord. Probeer het opnieuw.',
          );
        }

        return {
          folder: {
            id: body.folder.id,
            name: body.folder.name,
          },
          items: body.items.filter(isSharePointItem),
        };
      },
    });
  } catch (error) {
    throw toSharePointError(
      error,
      'De SharePoint-mapinhoud kon niet worden opgehaald. Probeer het opnieuw.',
    );
  }
}

/**
 * Downloads a selected brandbook PDF via our backend as a File for pdf.js.
 */
export async function downloadSharePointBrandbookFile(
  fileId: string,
): Promise<File> {
  try {
    const result = await postBinary({
      path: apiUrl('sharePointBrandbookDownload'),
      body: { fileId },
      fallbackErrorMessage: 'Downloaden mislukt. Probeer het opnieuw.',
    });

    const fileName =
      result.fileName && result.fileName.trim()
        ? result.fileName.trim()
        : 'brandbook.pdf';

    console.log('[SharePoint] PDF download ok', {
      fileName,
      status: result.status,
      mimeType: result.mimeType,
      byteLength: result.byteLength,
      step: 'download-to-file',
    });

    // Copy into a standalone ArrayBuffer so File/pdf.js own the bytes.
    const copy = new Uint8Array(result.bytes.byteLength);
    copy.set(result.bytes);

    return new File([copy], fileName, {
      type: 'application/pdf',
    });
  } catch (error) {
    throw toSharePointError(
      error,
      'Downloaden mislukt. Probeer het opnieuw.',
    );
  }
}

export function isSharePointItem(value: unknown): value is SharePointItem {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const item = value as SharePointItem;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    (item.type === 'folder' || item.type === 'pdf') &&
    typeof item.size === 'number' &&
    typeof item.lastModifiedDateTime === 'string'
  );
}

export function createRootBreadcrumb(
  folder: SharePointBreadcrumbItem,
): SharePointBreadcrumbItem[] {
  return [{ id: folder.id, name: folder.name }];
}

export function pushBreadcrumb(
  trail: readonly SharePointBreadcrumbItem[],
  folder: SharePointBreadcrumbItem,
): SharePointBreadcrumbItem[] {
  return [...trail, { id: folder.id, name: folder.name }];
}

export function popBreadcrumb(
  trail: readonly SharePointBreadcrumbItem[],
): SharePointBreadcrumbItem[] {
  if (trail.length <= 1) {
    return [...trail];
  }
  return trail.slice(0, -1);
}

export function truncateBreadcrumb(
  trail: readonly SharePointBreadcrumbItem[],
  index: number,
): SharePointBreadcrumbItem[] {
  if (index < 0 || index >= trail.length) {
    return [...trail];
  }
  return trail.slice(0, index + 1);
}

function toSharePointError(
  error: unknown,
  fallback: string,
): SharePointRequestError {
  if (error instanceof SharePointRequestError) {
    return error;
  }
  if (error instanceof ApiClientError) {
    return new SharePointRequestError(error.message, error.statusCode);
  }
  return new SharePointRequestError(fallback);
}
