import type { SharePointEnvConfig } from '../../config.js';
import {
  SharePointServiceError,
  sharePointDownloadFailedError,
  sharePointFileNotFoundError,
  sharePointFolderNotFoundError,
  sharePointInvalidFolderError,
  sharePointOutsideRootError,
} from './errors.js';
import type { FetchLike } from './graph-auth.js';
import { logSharePointOperation } from './operation-log.js';

const PDF_MIME = 'application/pdf';
const MAX_PARENT_WALK = 64;

export type GraphDriveItemMeta = {
  id?: string;
  name?: string;
  size?: number;
  lastModifiedDateTime?: string;
  file?: { mimeType?: string };
  folder?: unknown;
  parentReference?: {
    driveId?: string;
    id?: string;
  };
};

export function isGraphFolder(meta: GraphDriveItemMeta): boolean {
  return meta.folder !== undefined && meta.folder !== null;
}

export function isGraphPdf(meta: GraphDriveItemMeta): boolean {
  if (isGraphFolder(meta)) {
    return false;
  }
  const mimeType = meta.file?.mimeType?.trim().toLowerCase() || '';
  const name = meta.name?.trim() || '';
  return mimeType === PDF_MIME || name.toLowerCase().endsWith('.pdf');
}

export async function fetchDriveItemMeta(
  sharePointConfig: SharePointEnvConfig,
  itemId: string,
  token: string,
  fetchImpl: FetchLike,
): Promise<GraphDriveItemMeta> {
  const url =
    `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(sharePointConfig.driveId)}` +
    `/items/${encodeURIComponent(itemId)}` +
    `?$select=id,name,size,lastModifiedDateTime,file,folder,parentReference`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
  } catch {
    throw sharePointDownloadFailedError();
  }

  if (response.status === 404) {
    throw sharePointFileNotFoundError();
  }

  if (!response.ok) {
    console.error('Microsoft Graph metadata request failed.', {
      action: 'item meta',
      status: response.status,
    });
    throw sharePointDownloadFailedError();
  }

  try {
    return (await response.json()) as GraphDriveItemMeta;
  } catch {
    throw sharePointDownloadFailedError();
  }
}

/**
 * Ensures the item is the configured root or a descendant of it (same drive).
 * Returns the fetched metadata for the starting itemId.
 */
export async function assertItemWithinRoot(
  sharePointConfig: SharePointEnvConfig,
  itemId: string,
  token: string,
  fetchImpl: FetchLike,
): Promise<GraphDriveItemMeta> {
  const trimmedId = itemId.trim();
  if (!trimmedId) {
    throw sharePointOutsideRootError();
  }

  const start = await fetchDriveItemMeta(
    sharePointConfig,
    trimmedId,
    token,
    fetchImpl,
  );

  if (!start.id) {
    throw sharePointFileNotFoundError();
  }

  if (start.id === sharePointConfig.rootFolderId) {
    return start;
  }

  let currentParentId = start.parentReference?.id;
  let currentDriveId = start.parentReference?.driveId;
  let depth = 0;

  while (currentParentId && depth < MAX_PARENT_WALK) {
    if (currentDriveId && currentDriveId !== sharePointConfig.driveId) {
      logSharePointOperation({
        operation: 'scope-denied',
        sharePointConfig,
        fileId: start.id,
        fileName: start.name?.trim(),
        detail: 'Item drive does not match configured SHAREPOINT_DRIVE_ID.',
      });
      throw sharePointOutsideRootError();
    }

    if (currentParentId === sharePointConfig.rootFolderId) {
      return start;
    }

    const parent = await fetchDriveItemMeta(
      sharePointConfig,
      currentParentId,
      token,
      fetchImpl,
    );

    if (!parent.id) {
      logSharePointOperation({
        operation: 'scope-denied',
        sharePointConfig,
        fileId: start.id,
        fileName: start.name?.trim(),
        detail: 'Parent chain broke before reaching sandbox root.',
      });
      throw sharePointOutsideRootError();
    }

    if (parent.id === sharePointConfig.rootFolderId) {
      return start;
    }

    currentParentId = parent.parentReference?.id;
    currentDriveId = parent.parentReference?.driveId;
    depth += 1;
  }

  logSharePointOperation({
    operation: 'scope-denied',
    sharePointConfig,
    fileId: start.id,
    fileName: start.name?.trim(),
    detail:
      'Item is outside SHAREPOINT_ROOT_FOLDER_ID (not a descendant of the sandbox root).',
  });
  throw sharePointOutsideRootError();
}

export async function assertFolderWithinRoot(
  sharePointConfig: SharePointEnvConfig,
  folderId: string,
  token: string,
  fetchImpl: FetchLike,
): Promise<GraphDriveItemMeta> {
  const meta = await assertItemWithinRoot(
    sharePointConfig,
    folderId,
    token,
    fetchImpl,
  );

  if (meta.id === sharePointConfig.rootFolderId) {
    return meta;
  }

  if (!isGraphFolder(meta)) {
    throw sharePointInvalidFolderError();
  }

  return meta;
}

export async function assertRootFolderExists(
  sharePointConfig: SharePointEnvConfig,
  token: string,
  fetchImpl: FetchLike,
): Promise<GraphDriveItemMeta> {
  try {
    const meta = await fetchDriveItemMeta(
      sharePointConfig,
      sharePointConfig.rootFolderId,
      token,
      fetchImpl,
    );
    if (!meta.id) {
      throw sharePointFolderNotFoundError();
    }
    return meta;
  } catch (error) {
    if (
      error instanceof SharePointServiceError &&
      error.code === 'FILE_NOT_FOUND'
    ) {
      throw sharePointFolderNotFoundError();
    }
    throw error;
  }
}
