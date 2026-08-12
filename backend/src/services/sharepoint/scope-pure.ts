import type { SharePointEnvConfig } from '../../config.js';
import {
  sharePointInvalidFolderError,
  sharePointOutsideRootError,
} from './errors.js';
import {
  isGraphFolder,
  type GraphDriveItemMeta,
} from './scope.js';

/**
 * Pure helper: given a chain of parent ids from item → … → drive root,
 * decide if the item is under the configured SharePoint root.
 *
 * `ancestorIds` should start with the item's immediate parent and walk upward
 * (excluding the item itself). Include the root id when reached.
 */
export function isDescendantOfRoot(
  rootFolderId: string,
  itemId: string,
  ancestorIds: readonly string[],
): boolean {
  if (!itemId.trim()) {
    return false;
  }
  if (itemId === rootFolderId) {
    return true;
  }
  return ancestorIds.includes(rootFolderId);
}

/** Pure folder gate used by browse tests. */
export function assertFolderMetaAllowed(
  sharePointConfig: SharePointEnvConfig,
  meta: GraphDriveItemMeta,
  isWithinRoot: boolean,
): void {
  if (!isWithinRoot) {
    throw sharePointOutsideRootError();
  }
  if (meta.id === sharePointConfig.rootFolderId) {
    return;
  }
  if (!isGraphFolder(meta)) {
    throw sharePointInvalidFolderError();
  }
}
