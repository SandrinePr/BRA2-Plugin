/**
 * Central API configuration for the Figma plugin UI.
 *
 * Development default: http://localhost:8787
 * Production: set API_BASE_URL at build time, e.g.
 *   set API_BASE_URL=https://api.example.com&& npm run build
 * (PowerShell: $env:API_BASE_URL="https://api.example.com"; npm run build)
 *
 * When moving to production, also add that origin to manifest.json
 * networkAccess.allowedDomains (and keep or remove localhost as needed).
 */

declare const __API_BASE_URL__: string | undefined;

const DEFAULT_API_BASE_URL = 'http://localhost:8787';

function resolveApiBaseUrl(): string {
  const fromDefine =
    typeof __API_BASE_URL__ === 'string' ? __API_BASE_URL__.trim() : '';
  if (fromDefine) {
    return fromDefine.replace(/\/$/, '');
  }
  return DEFAULT_API_BASE_URL;
}

export const API_BASE_URL = resolveApiBaseUrl();

/** True when the plugin talks to a developer machine (localhost). */
export function isLocalDevBackend(): boolean {
  try {
    const host = new URL(API_BASE_URL).hostname;
    return host === 'localhost' || host === '127.0.0.1';
  } catch {
    return API_BASE_URL.includes('localhost');
  }
}

/** User-facing message when fetch to the backend fails (network / offline). */
export function backendUnreachableMessage(): string {
  if (isLocalDevBackend()) {
    return 'De analyse-backend is niet bereikbaar. Start de lokale server (npm run backend:dev) en probeer het opnieuw.';
  }
  return 'De analyse-service is tijdelijk niet bereikbaar. Probeer het later opnieuw of neem contact op met IT.';
}

export const API_PATHS = {
  analyzeBrandbook: '/api/analyze-brandbook',
  generateHomepageConcept: '/api/generate-homepage-concept',
  generateWebsiteConcept: '/api/generate-website-concept',
  generateSocialPost: '/api/generate-social-post',
  generateCampaignVisual: '/api/generate-campaign-visual',
  generateBusinessCard: '/api/generate-business-card',
  sharePointItems: '/api/sharepoint/items',
  sharePointBrandbookDownload: '/api/sharepoint/brandbooks/download',
} as const;

export function apiUrl(path: keyof typeof API_PATHS | string): string {
  const resolved = path in API_PATHS ? API_PATHS[path as keyof typeof API_PATHS] : path;
  return `${API_BASE_URL}${resolved.startsWith('/') ? resolved : `/${resolved}`}`;
}
