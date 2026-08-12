import type {
  ListSharePointItemsSuccessResponse,
  SharePointItem,
} from '../../../../shared/sharepoint.js';
import type { SharePointEnvConfig } from '../../config.js';
import {
  sharePointFolderNotFoundError,
  sharePointListFailedError,
  sharePointListingLimitError,
} from './errors.js';
import type { FetchLike } from './graph-auth.js';
import { getGraphAccessToken } from './graph-auth.js';
import { logSharePointOperation } from './operation-log.js';
import {
  assertFolderWithinRoot,
  assertRootFolderExists,
  isGraphFolder,
  isGraphPdf,
  type GraphDriveItemMeta,
} from './scope.js';

const MAX_LIST_PAGES = 25;
const MAX_LIST_ITEMS = 2000;
const PAGE_SIZE = 200;

type GraphChildrenPage = {
  value?: GraphDriveItemMeta[];
  '@odata.nextLink'?: string;
};

/**
 * Lists folders and PDF files in a folder under the configured root.
 * Without folderId, lists the configured SHAREPOINT_ROOT_FOLDER_ID.
 */
export async function listSharePointItems(
  sharePointConfig: SharePointEnvConfig,
  folderId: string | undefined,
  fetchImpl: FetchLike = fetch,
): Promise<ListSharePointItemsSuccessResponse> {
  const token = await getGraphAccessToken(sharePointConfig, fetchImpl);

  const targetFolderId = folderId?.trim() || sharePointConfig.rootFolderId;
  const isRoot = targetFolderId === sharePointConfig.rootFolderId;

  const rootMeta = await assertRootFolderExists(
    sharePointConfig,
    token,
    fetchImpl,
  );
  const rootFolderName = rootMeta.name?.trim() || sharePointConfig.rootFolderId;

  let folderMeta: GraphDriveItemMeta;
  if (isRoot) {
    folderMeta = rootMeta;
  } else {
    folderMeta = await assertFolderWithinRoot(
      sharePointConfig,
      targetFolderId,
      token,
      fetchImpl,
    );
  }

  const rawChildren = await listAllChildren(
    sharePointConfig,
    folderMeta.id!,
    token,
    fetchImpl,
  );

  const items = mapBrowseItems(rawChildren);

  logSharePointOperation({
    operation: 'list',
    sharePointConfig,
    rootFolderName,
    folderId: folderMeta.id!,
    folderName: folderMeta.name?.trim() || folderMeta.id!,
    itemCount: items.length,
    detail: isRoot
      ? 'Listing configured sandbox root folder.'
      : 'Listing subfolder within sandbox root.',
  });

  return {
    folder: {
      id: folderMeta.id!,
      name: folderMeta.name?.trim() || 'SharePoint',
    },
    items,
  };
}

export async function listAllChildren(
  sharePointConfig: SharePointEnvConfig,
  folderId: string,
  token: string,
  fetchImpl: FetchLike,
): Promise<GraphDriveItemMeta[]> {
  let nextUrl: string | null =
    `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(sharePointConfig.driveId)}` +
    `/items/${encodeURIComponent(folderId)}/children` +
    `?$select=id,name,size,lastModifiedDateTime,file,folder&$top=${PAGE_SIZE}`;

  const collected: GraphDriveItemMeta[] = [];
  let pages = 0;

  while (nextUrl) {
    if (pages >= MAX_LIST_PAGES || collected.length >= MAX_LIST_ITEMS) {
      throw sharePointListingLimitError();
    }

    let response: Response;
    try {
      response = await fetchImpl(nextUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      throw sharePointListFailedError();
    }

    if (response.status === 404) {
      throw sharePointFolderNotFoundError();
    }

    if (!response.ok) {
      console.error('Microsoft Graph request failed.', {
        action: 'list children',
        status: response.status,
      });
      throw sharePointListFailedError();
    }

    let payload: GraphChildrenPage;
    try {
      payload = (await response.json()) as GraphChildrenPage;
    } catch {
      throw sharePointListFailedError();
    }

    const pageItems = payload.value ?? [];
    collected.push(...pageItems);
    pages += 1;

    const nextLink = payload['@odata.nextLink'];
    nextUrl = typeof nextLink === 'string' && nextLink.trim() ? nextLink : null;
  }

  if (collected.length > MAX_LIST_ITEMS) {
    throw sharePointListingLimitError();
  }

  return collected;
}

/** Pure helper — unit-tested without Graph. */
export function mapBrowseItems(items: GraphDriveItemMeta[]): SharePointItem[] {
  const result: SharePointItem[] = [];

  for (const item of items) {
    if (!item.id || !item.name) {
      continue;
    }

    if (isGraphFolder(item)) {
      result.push({
        id: item.id,
        name: item.name,
        type: 'folder',
        size: typeof item.size === 'number' ? item.size : 0,
        lastModifiedDateTime:
          typeof item.lastModifiedDateTime === 'string'
            ? item.lastModifiedDateTime
            : '',
      });
      continue;
    }

    if (isGraphPdf(item)) {
      result.push({
        id: item.id,
        name: item.name,
        type: 'pdf',
        size: typeof item.size === 'number' ? item.size : 0,
        lastModifiedDateTime:
          typeof item.lastModifiedDateTime === 'string'
            ? item.lastModifiedDateTime
            : '',
      });
    }
  }

  result.sort((a, b) => {
    if (a.type !== b.type) {
      return a.type === 'folder' ? -1 : 1;
    }
    return a.name.localeCompare(b.name, 'nl', { sensitivity: 'base' });
  });

  return result;
}
