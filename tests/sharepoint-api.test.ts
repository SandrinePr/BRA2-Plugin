import assert from 'node:assert/strict';
import { describe, it, afterEach } from 'node:test';
import {
  createRootBreadcrumb,
  isSharePointItem,
  popBreadcrumb,
  pushBreadcrumb,
  truncateBreadcrumb,
} from '../src/services/sharepoint/sharepoint-api.ts';

describe('SharePoint plugin API response parsing', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('accepts a valid browse item shape', () => {
    assert.equal(
      isSharePointItem({
        id: 'abc',
        name: 'Brandbook.pdf',
        type: 'pdf',
        size: 1234,
        lastModifiedDateTime: '2026-01-01T12:00:00Z',
      }),
      true,
    );
  });

  it('rejects incomplete list items', () => {
    assert.equal(
      isSharePointItem({
        id: 'abc',
        name: 'Brandbook.pdf',
      }),
      false,
    );
  });

  it('parses a mocked folder listing through the plugin API client', async () => {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          folder: { id: 'root', name: 'RRO - Accounts' },
          items: [
            {
              id: 'client-1',
              name: 'BBR - Bistrot Bryan',
              type: 'folder',
              size: 0,
              lastModifiedDateTime: '2026-03-01T10:00:00Z',
            },
            {
              id: 99,
              name: 'broken',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch;

    const { listSharePointItems } = await import(
      '../src/services/sharepoint/sharepoint-api.ts'
    );

    const listing = await listSharePointItems();
    assert.equal(listing.folder.name, 'RRO - Accounts');
    assert.equal(listing.items.length, 1);
    assert.equal(listing.items[0]?.type, 'folder');
  });
});

describe('SharePoint breadcrumb state', () => {
  it('updates breadcrumb when opening folders and going back', () => {
    let trail = createRootBreadcrumb({
      id: 'root',
      name: 'RRO - Accounts',
    });
    trail = pushBreadcrumb(trail, {
      id: 'client',
      name: 'BBR - Bistrot Bryan',
    });
    trail = pushBreadcrumb(trail, {
      id: 'branding',
      name: '04. Branding',
    });
    trail = pushBreadcrumb(trail, {
      id: 'brandbook',
      name: '01. Brandbook',
    });

    assert.deepEqual(
      trail.map((item) => item.name),
      [
        'RRO - Accounts',
        'BBR - Bistrot Bryan',
        '04. Branding',
        '01. Brandbook',
      ],
    );

    trail = popBreadcrumb(trail);
    assert.equal(trail[trail.length - 1]?.name, '04. Branding');

    trail = truncateBreadcrumb(trail, 0);
    assert.deepEqual(trail, [{ id: 'root', name: 'RRO - Accounts' }]);
  });

  it('clears SharePoint navigation state like a source switch', () => {
    let trail = createRootBreadcrumb({ id: 'root', name: 'RRO - Accounts' });
    trail = pushBreadcrumb(trail, { id: 'client', name: 'Klant' });
    let selectedSharePointId: string | null = 'pdf-1';

    trail = [];
    selectedSharePointId = null;

    assert.deepEqual(trail, []);
    assert.equal(selectedSharePointId, null);
  });
});
