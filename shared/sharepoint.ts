/**
 * Shared SharePoint browse/download contracts (plugin ↔ backend).
 * Microsoft secrets never appear in these types or the plugin.
 */

export type SharePointItemType = 'folder' | 'pdf';

export type SharePointItem = {
  id: string;
  name: string;
  type: SharePointItemType;
  size: number;
  lastModifiedDateTime: string;
};

export type SharePointFolderRef = {
  id: string;
  name: string;
};

export type SharePointBreadcrumbItem = {
  id: string;
  name: string;
};

export type ListSharePointItemsSuccessResponse = {
  folder: SharePointFolderRef;
  items: SharePointItem[];
};

export type ListSharePointItemsErrorResponse = {
  error: string;
};

export type DownloadSharePointBrandbookRequest = {
  fileId: string;
};

export type DownloadSharePointBrandbookErrorResponse = {
  error: string;
};
