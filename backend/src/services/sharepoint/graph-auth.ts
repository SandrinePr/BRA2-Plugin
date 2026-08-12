import type { SharePointEnvConfig } from '../../config.js';
import {
  SharePointServiceError,
  sharePointAuthFailedError,
} from './errors.js';

type TokenCache = {
  accessToken: string;
  expiresAtMs: number;
};

let tokenCache: TokenCache | null = null;

export type FetchLike = (
  input: string,
  init?: RequestInit,
) => Promise<Response>;

/**
 * OAuth 2.0 client credentials against Microsoft Entra ID.
 * Tokens are cached in memory; never logged.
 */
export async function getGraphAccessToken(
  sharePointConfig: SharePointEnvConfig,
  fetchImpl: FetchLike = fetch,
): Promise<string> {
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAtMs > now + 60_000) {
    return tokenCache.accessToken;
  }

  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(
    sharePointConfig.tenantId,
  )}/oauth2/v2.0/token`;

  const body = new URLSearchParams({
    client_id: sharePointConfig.clientId,
    client_secret: sharePointConfig.clientSecret,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });

  let response: Response;
  try {
    response = await fetchImpl(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    });
  } catch {
    throw sharePointAuthFailedError();
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    logSafeAuthFailure(response.status, payload);
    throw sharePointAuthFailedError();
  }

  const accessToken =
    payload &&
    typeof payload === 'object' &&
    'access_token' in payload &&
    typeof (payload as { access_token?: unknown }).access_token === 'string'
      ? (payload as { access_token: string }).access_token
      : null;

  const expiresIn =
    payload &&
    typeof payload === 'object' &&
    'expires_in' in payload &&
    typeof (payload as { expires_in?: unknown }).expires_in === 'number'
      ? (payload as { expires_in: number }).expires_in
      : 3600;

  if (!accessToken) {
    logSafeAuthFailure(response.status, { reason: 'missing_access_token' });
    throw sharePointAuthFailedError();
  }

  tokenCache = {
    accessToken,
    expiresAtMs: Date.now() + expiresIn * 1000,
  };

  return accessToken;
}

/** Clears cached token (tests / forced refresh). */
export function clearGraphTokenCache(): void {
  tokenCache = null;
}

function logSafeAuthFailure(status: number, payload: unknown): void {
  const errorCode =
    payload &&
    typeof payload === 'object' &&
    'error' in payload &&
    typeof (payload as { error?: unknown }).error === 'string'
      ? (payload as { error: string }).error
      : undefined;

  console.error('Microsoft Graph token request failed.', {
    status,
    error: errorCode,
  });
}

export function assertSharePointServiceError(
  error: unknown,
): asserts error is SharePointServiceError {
  if (!(error instanceof SharePointServiceError)) {
    throw error;
  }
}
