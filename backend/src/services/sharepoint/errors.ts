export class SharePointServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = 'SharePointServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function sharePointNotConfiguredError(): SharePointServiceError {
  return new SharePointServiceError(
    'SharePoint is niet geconfigureerd. Vul de Microsoft- en SharePoint-variabelen in backend/.env (inclusief SHAREPOINT_ROOT_FOLDER_ID).',
    503,
    'NOT_CONFIGURED',
  );
}

export function sharePointAuthFailedError(): SharePointServiceError {
  return new SharePointServiceError(
    'Microsoft-authenticatie is mislukt. Controleer de Entra-appgegevens in backend/.env.',
    502,
    'AUTH_FAILED',
  );
}

export function sharePointFolderNotFoundError(): SharePointServiceError {
  return new SharePointServiceError(
    'De SharePoint-map of -drive is niet gevonden. Controleer SHAREPOINT_DRIVE_ID en SHAREPOINT_ROOT_FOLDER_ID.',
    404,
    'FOLDER_NOT_FOUND',
  );
}

export function sharePointFileNotFoundError(): SharePointServiceError {
  return new SharePointServiceError(
    'Dit bestand bestaat niet meer of is niet beschikbaar.',
    404,
    'FILE_NOT_FOUND',
  );
}

export function sharePointOutsideRootError(): SharePointServiceError {
  return new SharePointServiceError(
    'Deze map of dit bestand ligt buiten de toegestane SharePoint-startmap.',
    403,
    'OUTSIDE_ROOT',
  );
}

export function sharePointInvalidFileError(): SharePointServiceError {
  return new SharePointServiceError(
    'Alleen PDF-bestanden binnen de SharePoint-startmap kunnen worden gebruikt.',
    400,
    'INVALID_FILE',
  );
}

export function sharePointInvalidFolderError(): SharePointServiceError {
  return new SharePointServiceError(
    'Alleen mappen binnen de SharePoint-startmap kunnen worden geopend.',
    400,
    'INVALID_FOLDER',
  );
}

export function sharePointFileTooLargeError(): SharePointServiceError {
  return new SharePointServiceError(
    'Het brandbook is te groot om te downloaden. Kies een kleiner PDF-bestand.',
    413,
    'FILE_TOO_LARGE',
  );
}

export function sharePointDownloadFailedError(): SharePointServiceError {
  return new SharePointServiceError(
    'Het brandbook kon niet worden gedownload. Probeer het opnieuw.',
    502,
    'DOWNLOAD_FAILED',
  );
}

export function sharePointListFailedError(): SharePointServiceError {
  return new SharePointServiceError(
    'De SharePoint-mapinhoud kon niet worden opgehaald. Probeer het opnieuw.',
    502,
    'LIST_FAILED',
  );
}

export function sharePointListingLimitError(): SharePointServiceError {
  return new SharePointServiceError(
    'De map bevat te veel items om veilig te tonen. Verklein de map of neem contact op met beheer.',
    502,
    'LISTING_LIMIT',
  );
}
