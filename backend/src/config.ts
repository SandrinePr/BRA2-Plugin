import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_BRANDBOOK_TEXT_LENGTH as DEFAULT_MAX_TEXT_LENGTH } from '../../shared/brand-analysis.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Always backend/.env — never the project root. */
const ENV_PATH = path.resolve(__dirname, '../.env');

/**
 * Load backend/.env as source of truth.
 * override: true so a stale User/Process ANTHROPIC_API_KEY cannot mask .env.
 */
const dotenvResult = dotenv.config({ path: ENV_PATH, override: true });

function normalizeEnvValue(value: string | undefined): string | undefined {
  if (value == null) {
    return undefined;
  }
  let normalized = value.trim();
  if (
    (normalized.startsWith('"') && normalized.endsWith('"')) ||
    (normalized.startsWith("'") && normalized.endsWith("'"))
  ) {
    normalized = normalized.slice(1, -1).trim();
  }
  return normalized || undefined;
}

function required(name: string): string {
  const value = normalizeEnvValue(process.env[name]);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | undefined {
  return normalizeEnvValue(process.env[name]);
}

function logAnthropicKeyFingerprint(apiKey: string): void {
  console.log('[Config] ANTHROPIC_API_KEY fingerprint', {
    envPath: ENV_PATH,
    dotenvError: dotenvResult.error?.message ?? null,
    present: true,
    length: apiKey.length,
    prefix: apiKey.slice(0, 7),
    suffix: apiKey.slice(-4),
  });
}

function optionalInt(name: string, fallback: number): number {
  const raw = normalizeEnvValue(process.env[name]);
  if (!raw) {
    return fallback;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid integer for environment variable: ${name}`);
  }

  return parsed;
}

/** Default 20 MB — temporary download only, no permanent storage. */
const DEFAULT_MAX_SHAREPOINT_FILE_BYTES = 20 * 1024 * 1024;

/**
 * Resolves the SharePoint navigation root.
 * Does not silently fall back to SHAREPOINT_BRANDBOOK_FOLDER_ID
 * (that pointed at a leaf brandbook folder).
 */
function resolveRootFolderId(): string | undefined {
  const root = optional('SHAREPOINT_ROOT_FOLDER_ID');
  if (root) {
    return root;
  }

  const legacy = optional('SHAREPOINT_BRANDBOOK_FOLDER_ID');
  if (legacy) {
    console.error(
      'SHAREPOINT_BRANDBOOK_FOLDER_ID is verouderd en wordt genegeerd. ' +
        'Stel SHAREPOINT_ROOT_FOLDER_ID in (test: “AAA - Test BRA2 Automation”; productie later: “RRO - Accounts”).',
    );
  }

  return undefined;
}

export type SharePointEnvConfig = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  siteId: string;
  driveId: string;
  rootFolderId: string;
  maxFileSizeBytes: number;
};

const anthropicApiKey = required('ANTHROPIC_API_KEY');
logAnthropicKeyFingerprint(anthropicApiKey);

export const config = {
  port: optionalInt('PORT', 8787),
  anthropicApiKey,
  claudeModel: normalizeEnvValue(process.env.CLAUDE_MODEL) || 'claude-sonnet-4-5',
  maxBrandbookTextLength: optionalInt(
    'MAX_BRANDBOOK_TEXT_LENGTH',
    DEFAULT_MAX_TEXT_LENGTH,
  ),
  sharePoint: {
    tenantId: optional('MICROSOFT_TENANT_ID'),
    clientId: optional('MICROSOFT_CLIENT_ID'),
    clientSecret: optional('MICROSOFT_CLIENT_SECRET'),
    siteId: optional('SHAREPOINT_SITE_ID'),
    driveId: optional('SHAREPOINT_DRIVE_ID'),
    rootFolderId: resolveRootFolderId(),
    maxFileSizeBytes: optionalInt(
      'SHAREPOINT_MAX_FILE_SIZE_BYTES',
      DEFAULT_MAX_SHAREPOINT_FILE_BYTES,
    ),
  },
};

export function isSharePointConfigured(): boolean {
  const sp = config.sharePoint;
  return Boolean(
    sp.tenantId &&
      sp.clientId &&
      sp.clientSecret &&
      sp.siteId &&
      sp.driveId &&
      sp.rootFolderId,
  );
}

export function requireSharePointConfig(): SharePointEnvConfig {
  if (!isSharePointConfigured()) {
    throw new Error('SHAREPOINT_NOT_CONFIGURED');
  }

  const sp = config.sharePoint;
  return {
    tenantId: sp.tenantId!,
    clientId: sp.clientId!,
    clientSecret: sp.clientSecret!,
    siteId: sp.siteId!,
    driveId: sp.driveId!,
    rootFolderId: sp.rootFolderId!,
    maxFileSizeBytes: sp.maxFileSizeBytes,
  };
}
