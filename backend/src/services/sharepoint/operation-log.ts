import type { SharePointEnvConfig } from '../../config.js';

/**
 * Safe SharePoint operation logs — never tokens/secrets.
 * Makes the active sandbox root and target folder visible in the backend console.
 */
export function logSharePointOperation(input: {
  operation: 'list' | 'download' | 'scope-denied';
  sharePointConfig: SharePointEnvConfig;
  rootFolderName?: string;
  folderId?: string;
  folderName?: string;
  fileId?: string;
  fileName?: string;
  itemCount?: number;
  detail?: string;
}): void {
  const { sharePointConfig } = input;
  console.log('[SharePoint]', {
    operation: input.operation,
    sandboxRootFolderId: sharePointConfig.rootFolderId,
    sandboxRootFolderName: input.rootFolderName ?? null,
    driveId: sharePointConfig.driveId,
    folderId: input.folderId ?? null,
    folderName: input.folderName ?? null,
    fileId: input.fileId ?? null,
    fileName: input.fileName ?? null,
    itemCount: input.itemCount ?? null,
    detail: input.detail ?? null,
    note: 'Alle acties zijn beperkt tot descendants van sandboxRootFolderId.',
  });
}
