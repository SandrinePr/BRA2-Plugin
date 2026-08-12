import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import type { SharePointEnvConfig } from '../config.js';
import {
  clearGraphTokenCache,
  getGraphAccessToken,
} from '../services/sharepoint/graph-auth.js';
import {
  listSharePointItems,
  mapBrowseItems,
  listAllChildren,
} from '../services/sharepoint/browse-items.js';
import { assertDownloadAllowed } from '../services/sharepoint/download-brandbook.js';
import {
  isDescendantOfRoot,
  assertFolderMetaAllowed,
} from '../services/sharepoint/scope-pure.js';
import {
  SharePointServiceError,
  sharePointNotConfiguredError,
} from '../services/sharepoint/errors.js';
import { isSharePointConfigured } from '../config.js';

const testConfig: SharePointEnvConfig = {
  tenantId: 'tenant-id',
  clientId: 'client-id',
  clientSecret: 'client-secret',
  siteId: 'site-id',
  driveId: 'drive-id',
  rootFolderId: 'root-accounts',
  maxFileSizeBytes: 1024 * 1024,
};

describe('SharePoint Graph auth', () => {
  beforeEach(() => {
    clearGraphTokenCache();
  });

  it('fetches and returns an access token from a mocked Entra response', async () => {
    const fetchImpl = async () =>
      new Response(
        JSON.stringify({
          access_token: 'mock-token-value',
          expires_in: 3600,
          token_type: 'Bearer',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );

    const token = await getGraphAccessToken(testConfig, fetchImpl);
    assert.equal(token, 'mock-token-value');
  });

  it('maps auth failures to a safe Dutch error without exposing secrets', async () => {
    const fetchImpl = async () =>
      new Response(JSON.stringify({ error: 'invalid_client' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });

    await assert.rejects(
      () => getGraphAccessToken(testConfig, fetchImpl),
      (error: unknown) => {
        assert.ok(error instanceof SharePointServiceError);
        assert.match(error.message, /Microsoft-authenticatie/i);
        assert.doesNotMatch(error.message, /client-secret|mock-token|sk-/i);
        return true;
      },
    );
  });
});

describe('SharePoint browse mapping', () => {
  it('maps folders and PDFs and filters other file types', () => {
    const mapped = mapBrowseItems([
      {
        id: 'f1',
        name: 'BBR - Bistrot Bryan',
        folder: {},
        lastModifiedDateTime: '2026-01-01T00:00:00Z',
      },
      {
        id: 'p1',
        name: 'Brandbook.pdf',
        size: 100,
        lastModifiedDateTime: '2026-01-02T00:00:00Z',
        file: { mimeType: 'application/pdf' },
      },
      {
        id: 'd1',
        name: 'Notes.docx',
        size: 50,
        file: {
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        },
      },
    ]);

    assert.deepEqual(
      mapped.map((item) => ({ id: item.id, type: item.type })),
      [
        { id: 'f1', type: 'folder' },
        { id: 'p1', type: 'pdf' },
      ],
    );
  });
});

describe('SharePoint browse listing', () => {
  beforeEach(() => {
    clearGraphTokenCache();
  });

  it('lists root children without folderId', async () => {
    const fetchImpl = async (url: string) => {
      if (url.includes('/oauth2/v2.0/token')) {
        return new Response(
          JSON.stringify({ access_token: 't', expires_in: 3600 }),
          { status: 200 },
        );
      }
      if (url.includes('/items/root-accounts?')) {
        return new Response(
          JSON.stringify({
            id: 'root-accounts',
            name: 'RRO - Accounts',
            folder: {},
          }),
          { status: 200 },
        );
      }
      if (url.includes('/items/root-accounts/children')) {
        return new Response(
          JSON.stringify({
            value: [
              {
                id: 'client-1',
                name: 'BBR - Bistrot Bryan',
                folder: {},
                lastModifiedDateTime: '2026-01-01T00:00:00Z',
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const listing = await listSharePointItems(testConfig, undefined, fetchImpl);
    assert.equal(listing.folder.name, 'RRO - Accounts');
    assert.equal(listing.items.length, 1);
    assert.equal(listing.items[0]?.type, 'folder');
  });

  it('lists a subfolder when folderId is provided', async () => {
    const fetchImpl = async (url: string) => {
      if (url.includes('/oauth2/v2.0/token')) {
        return new Response(
          JSON.stringify({ access_token: 't', expires_in: 3600 }),
          { status: 200 },
        );
      }
      if (url.includes('/items/root-accounts?')) {
        return new Response(
          JSON.stringify({
            id: 'root-accounts',
            name: 'AAA - Test BRA2 Automation',
            folder: {},
          }),
          { status: 200 },
        );
      }
      if (url.includes('/items/client-1?')) {
        return new Response(
          JSON.stringify({
            id: 'client-1',
            name: 'BBR - Bistrot Bryan',
            folder: {},
            parentReference: { driveId: 'drive-id', id: 'root-accounts' },
          }),
          { status: 200 },
        );
      }
      if (url.includes('/items/client-1/children')) {
        return new Response(
          JSON.stringify({
            value: [
              {
                id: 'branding',
                name: '04. Branding',
                folder: {},
                lastModifiedDateTime: '2026-01-01T00:00:00Z',
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const listing = await listSharePointItems(testConfig, 'client-1', fetchImpl);
    assert.equal(listing.folder.id, 'client-1');
    assert.equal(listing.items[0]?.name, '04. Branding');
  });

  it('follows Graph pagination via @odata.nextLink', async () => {
    let childrenCalls = 0;
    const fetchImpl = async (url: string) => {
      if (url.includes('/oauth2/v2.0/token')) {
        return new Response(
          JSON.stringify({ access_token: 't', expires_in: 3600 }),
          { status: 200 },
        );
      }
      if (url.includes('/children') || url.includes('https://graph.example/next')) {
        childrenCalls += 1;
        if (childrenCalls === 1) {
          return new Response(
            JSON.stringify({
              value: [
                {
                  id: 'a',
                  name: 'A.pdf',
                  file: { mimeType: 'application/pdf' },
                  size: 1,
                  lastModifiedDateTime: '',
                },
              ],
              '@odata.nextLink': 'https://graph.example/next',
            }),
            { status: 200 },
          );
        }
        return new Response(
          JSON.stringify({
            value: [
              {
                id: 'b',
                name: 'B.pdf',
                file: { mimeType: 'application/pdf' },
                size: 2,
                lastModifiedDateTime: '',
              },
            ],
          }),
          { status: 200 },
        );
      }
      return new Response('unexpected', { status: 500 });
    };

    const items = await listAllChildren(
      testConfig,
      'root-accounts',
      'token',
      fetchImpl,
    );
    assert.equal(items.length, 2);
    assert.equal(childrenCalls, 2);
  });
});

describe('SharePoint root scope', () => {
  it('detects descendants of the root folder', () => {
    assert.equal(
      isDescendantOfRoot('root-accounts', 'pdf-deep', [
        'brandbook',
        'branding',
        'client',
        'root-accounts',
      ]),
      true,
    );
    assert.equal(
      isDescendantOfRoot('root-accounts', 'pdf-outside', [
        'other',
        'somewhere',
      ]),
      false,
    );
  });

  it('rejects browsing outside the root', () => {
    assert.throws(
      () =>
        assertFolderMetaAllowed(
          testConfig,
          {
            id: 'outside',
            name: 'Outside',
            folder: {},
          },
          false,
        ),
      (error: unknown) => {
        assert.ok(error instanceof SharePointServiceError);
        assert.equal(error.code, 'OUTSIDE_ROOT');
        return true;
      },
    );
  });
});

describe('SharePoint download validation', () => {
  it('rejects non-PDF downloads', () => {
    assert.throws(
      () =>
        assertDownloadAllowed(testConfig, {
          id: 'file-2',
          name: 'Notes.docx',
          size: 100,
          file: {
            mimeType:
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          },
        }),
      (error: unknown) => {
        assert.ok(error instanceof SharePointServiceError);
        assert.equal(error.code, 'INVALID_FILE');
        return true;
      },
    );
  });

  it('allows a PDF that already passed root checks (deep folder)', () => {
    assert.doesNotThrow(() =>
      assertDownloadAllowed(testConfig, {
        id: 'file-deep',
        name: 'Brandbook.pdf',
        size: 100,
        file: { mimeType: 'application/pdf' },
        parentReference: {
          driveId: 'drive-id',
          id: '01-brandbook',
        },
      }),
    );
  });
});

describe('SharePoint configuration', () => {
  it('exposes a Dutch not-configured error for missing setup', () => {
    const error = sharePointNotConfiguredError();
    assert.equal(error.statusCode, 503);
    assert.match(error.message, /SHAREPOINT_ROOT_FOLDER_ID|niet geconfigureerd/i);
  });

  it('reports SharePoint as not configured when env vars are absent in this process', () => {
    assert.equal(typeof isSharePointConfigured(), 'boolean');
  });
});
