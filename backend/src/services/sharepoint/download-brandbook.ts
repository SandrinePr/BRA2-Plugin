import type { SharePointEnvConfig } from '../../config.js';
import {
  sharePointDownloadFailedError,
  sharePointFileNotFoundError,
  sharePointFileTooLargeError,
  sharePointInvalidFileError,
} from './errors.js';
import type { FetchLike } from './graph-auth.js';
import { getGraphAccessToken } from './graph-auth.js';
import { logSharePointOperation } from './operation-log.js';
import {
  assertItemWithinRoot,
  assertRootFolderExists,
  isGraphFolder,
  isGraphPdf,
  type GraphDriveItemMeta,
} from './scope.js';

const PDF_MIME = 'application/pdf';

export type DownloadedBrandbook = {
  fileName: string;
  mimeType: string;
  bytes: Buffer;
};

/**
 * Downloads a PDF that is a descendant of the configured root folder.
 */
export async function downloadSharePointBrandbook(
  sharePointConfig: SharePointEnvConfig,
  fileId: string,
  fetchImpl: FetchLike = fetch,
): Promise<DownloadedBrandbook> {
  const trimmedId = fileId.trim();
  if (!trimmedId) {
    throw sharePointInvalidFileError();
  }

  const token = await getGraphAccessToken(sharePointConfig, fetchImpl);
  const rootMeta = await assertRootFolderExists(
    sharePointConfig,
    token,
    fetchImpl,
  );
  const rootFolderName = rootMeta.name?.trim() || sharePointConfig.rootFolderId;

  const meta = await assertItemWithinRoot(
    sharePointConfig,
    trimmedId,
    token,
    fetchImpl,
  );

  assertDownloadAllowed(sharePointConfig, meta);

  const fileName = meta.name?.trim() || 'brandbook.pdf';

  logSharePointOperation({
    operation: 'download',
    sharePointConfig,
    rootFolderName,
    folderId: meta.parentReference?.id,
    fileId: trimmedId,
    fileName,
    detail:
      'Temporary PDF download within sandbox root (not persisted on the server).',
  });

  const contentUrl =
    `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(sharePointConfig.driveId)}` +
    `/items/${encodeURIComponent(trimmedId)}/content`;

  let response: Response;
  try {
    response = await fetchImpl(contentUrl, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      redirect: 'follow',
    });
  } catch {
    throw sharePointDownloadFailedError();
  }

  if (response.status === 404) {
    throw sharePointFileNotFoundError();
  }

  if (!response.ok) {
    console.error('Microsoft Graph download failed.', {
      action: 'download content',
      status: response.status,
    });
    throw sharePointDownloadFailedError();
  }

  const arrayBuffer = await response.arrayBuffer();
  const bytes = Buffer.from(arrayBuffer);

  if (bytes.byteLength > sharePointConfig.maxFileSizeBytes) {
    throw sharePointFileTooLargeError();
  }

  const mimeType = meta.file?.mimeType?.trim() || PDF_MIME;

  return { fileName, mimeType, bytes };
}

/**
 * Pure PDF/size checks after the item has already been proven inside the root.
 */
export function assertDownloadAllowed(
  sharePointConfig: SharePointEnvConfig,
  meta: GraphDriveItemMeta,
): void {
  if (!meta.id || isGraphFolder(meta) || meta.id === sharePointConfig.rootFolderId) {
    throw sharePointInvalidFileError();
  }

  if (!isGraphPdf(meta)) {
    throw sharePointInvalidFileError();
  }

  const size = typeof meta.size === 'number' ? meta.size : 0;
  if (size > sharePointConfig.maxFileSizeBytes) {
    throw sharePointFileTooLargeError();
  }
}
