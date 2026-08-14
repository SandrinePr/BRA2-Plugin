import { backendUnreachableMessage } from '../../config';

export class ApiClientError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
  }
}

type JsonRequestOptions<TResponse> = {
  path: string;
  timeoutMs?: number;
  fallbackErrorMessage: string;
  parseResponse: (payload: unknown) => TResponse;
  mapStatusMessage?: (status: number, payload: unknown) => string | null;
};

type PostJsonOptions<TResponse> = JsonRequestOptions<TResponse> & {
  body: unknown;
};

type BinaryPostOptions = {
  path: string;
  body: unknown;
  timeoutMs?: number;
  fallbackErrorMessage: string;
  mapStatusMessage?: (status: number, payload: unknown) => string | null;
};

export type BinaryDownloadResult = {
  bytes: Uint8Array;
  fileName: string | null;
  mimeType: string | null;
  status: number;
  byteLength: number;
};

const DEFAULT_TIMEOUT_MS = 120_000;

/** Claude generation endpoints (single tool call, no vision pages). */
export const GENERATION_TIMEOUT_MS = 180_000;

/** Brandbook vision analysis — up to 18 page images; allow Render cold start + Claude. */
export const BRANDBOOK_ANALYSIS_TIMEOUT_MS = 360_000;
const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46] as const; // %PDF

/**
 * Shared typed JSON POST client for the plugin UI.
 * Never logs or exposes API keys / secrets.
 */
export async function postJson<TResponse>(
  options: PostJsonOptions<TResponse>,
): Promise<TResponse> {
  const response = await requestRaw({
    path: options.path,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options.body),
    timeoutMs: options.timeoutMs,
  });

  return parseJsonResponse(response, options);
}

/**
 * Shared typed JSON GET client for the plugin UI.
 */
export async function getJson<TResponse>(
  options: JsonRequestOptions<TResponse>,
): Promise<TResponse> {
  const response = await requestRaw({
    path: options.path,
    method: 'GET',
    timeoutMs: options.timeoutMs,
  });

  return parseJsonResponse(response, options);
}

/**
 * POST JSON and read a binary response (e.g. PDF download) as Uint8Array.
 * Error bodies may still be JSON with `{ error }`.
 */
export async function postBinary(
  options: BinaryPostOptions,
): Promise<BinaryDownloadResult> {
  const response = await requestRaw({
    path: options.path,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options.body),
    timeoutMs: options.timeoutMs,
  });

  const mimeType = response.headers.get('Content-Type');
  const fileName =
    readFileNameHeader(response.headers.get('X-Brandbook-File-Name')) ??
    readFileNameFromContentDisposition(
      response.headers.get('Content-Disposition'),
    );

  console.log('[API binary] response headers', {
    status: response.status,
    mimeType,
    fileName,
    step: 'binary-response-headers',
  });

  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    console.log('[API binary] download failed', {
      status: response.status,
      mimeType,
      fileName,
      step: 'binary-http-error',
    });

    const mapped = options.mapStatusMessage?.(response.status, payload) ?? null;
    if (mapped) {
      throw new ApiClientError(mapped, response.status);
    }

    const fromBody = readErrorField(payload);
    throw new ApiClientError(
      fromBody ?? options.fallbackErrorMessage,
      response.status,
    );
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await response.arrayBuffer());
  } catch {
    throw new ApiClientError(
      'Downloaden mislukt: de response kon niet als binary worden gelezen.',
      response.status,
    );
  }

  console.log('[API binary] bytes received', {
    status: response.status,
    mimeType,
    fileName,
    byteLength: bytes.byteLength,
    step: 'binary-bytes-received',
  });

  if (bytes.byteLength === 0) {
    throw new ApiClientError('Leeg bestand ontvangen.', response.status);
  }

  const looksLikeJsonError =
    bytes[0] === 0x7b /* { */ ||
    (mimeType && mimeType.toLowerCase().includes('application/json'));
  if (looksLikeJsonError && !hasPdfMagicHeader(bytes)) {
    throw new ApiClientError(
      'Downloaden mislukt: server gaf een foutresponse in plaats van een PDF.',
      response.status,
    );
  }

  if (mimeType && !isAcceptablePdfMime(mimeType) && !hasPdfMagicHeader(bytes)) {
    throw new ApiClientError(
      `Ongeldig MIME-type ontvangen (“${mimeType}”).`,
      response.status,
    );
  }

  if (!hasPdfMagicHeader(bytes)) {
    throw new ApiClientError(
      'Downloaden mislukt: ontvangen bytes zijn geen geldige PDF.',
      response.status,
    );
  }

  return {
    bytes,
    fileName,
    mimeType,
    status: response.status,
    byteLength: bytes.byteLength,
  };
}

function hasPdfMagicHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === PDF_MAGIC[0] &&
    bytes[1] === PDF_MAGIC[1] &&
    bytes[2] === PDF_MAGIC[2] &&
    bytes[3] === PDF_MAGIC[3]
  );
}

function isAcceptablePdfMime(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase().split(';')[0]?.trim() ?? '';
  return (
    normalized === 'application/pdf' ||
    normalized === 'application/octet-stream' ||
    normalized === 'binary/octet-stream'
  );
}

async function requestRaw(options: {
  path: string;
  method: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
}): Promise<Response> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await fetch(options.path, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      signal: controller.signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw new ApiClientError(
        'De aanvraag duurde te lang. Probeer het opnieuw.',
      );
    }
    throw new ApiClientError(backendUnreachableMessage());
  } finally {
    clearTimeout(timeoutId);
  }
}

async function parseJsonResponse<TResponse>(
  response: Response,
  options: JsonRequestOptions<TResponse>,
): Promise<TResponse> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const mapped = options.mapStatusMessage?.(response.status, payload) ?? null;
    if (mapped) {
      throw new ApiClientError(mapped, response.status);
    }

    const fromBody = readErrorField(payload);
    throw new ApiClientError(
      fromBody ?? options.fallbackErrorMessage,
      response.status,
    );
  }

  try {
    return options.parseResponse(payload);
  } catch (error) {
    if (error instanceof ApiClientError) {
      throw error;
    }
    throw new ApiClientError(options.fallbackErrorMessage, response.status);
  }
}

function readErrorField(payload: unknown): string | null {
  if (payload && typeof payload === 'object' && 'error' in payload) {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === 'string' && error.trim()) {
      return error;
    }
  }
  return null;
}

function readFileNameHeader(value: string | null): string | null {
  if (!value) {
    return null;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readFileNameFromContentDisposition(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const match = /filename="([^"]+)"/i.exec(value);
  return match?.[1] ?? null;
}

function isAbortError(error: unknown): boolean {
  return (
    !!error &&
    typeof error === 'object' &&
    'name' in error &&
    (error as { name?: string }).name === 'AbortError'
  );
}
