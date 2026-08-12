/**
 * Plugin API client tests (Node fetch mock; no real network).
 * Run via: npm test
 */

import assert from 'node:assert/strict';
import { describe, it, beforeEach, afterEach } from 'node:test';
import {
  ApiClientError,
  postBinary,
  postJson,
} from '../src/services/api/client.ts';

const originalFetch = globalThis.fetch;

describe('plugin API client', () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  beforeEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('throws a Dutch network error when the backend is unreachable', async () => {
    globalThis.fetch = (async () => {
      throw new TypeError('fetch failed');
    }) as typeof fetch;

    await assert.rejects(
      () =>
        postJson({
          path: 'http://localhost:8787/api/analyze-brandbook',
          body: { text: 'x' },
          fallbackErrorMessage: 'Fallback',
          parseResponse: () => ({ ok: true }),
        }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.match(
          (error as ApiClientError).message,
          /niet bereikbaar/i,
        );
        return true;
      },
    );
  });

  it('surfaces HTTP error bodies without exposing secrets', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Tekst te groot.' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        postJson({
          path: 'http://localhost:8787/api/analyze-brandbook',
          body: {},
          fallbackErrorMessage: 'Fallback',
          parseResponse: () => ({ ok: true }),
        }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal((error as ApiClientError).message, 'Tekst te groot.');
        assert.equal((error as ApiClientError).statusCode, 413);
        return true;
      },
    );
  });

  it('reads a PDF binary response as Uint8Array with metadata', async () => {
    const pdfBytes = new Uint8Array([
      0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a,
    ]);

    globalThis.fetch = (async () =>
      new Response(pdfBytes, {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'X-Brandbook-File-Name': encodeURIComponent('BBR - Brandbook.pdf'),
        },
      })) as typeof fetch;

    const result = await postBinary({
      path: 'http://localhost:8787/api/sharepoint/brandbooks/download',
      body: { fileId: 'abc' },
      fallbackErrorMessage: 'Downloaden mislukt.',
    });

    assert.equal(result.status, 200);
    assert.equal(result.fileName, 'BBR - Brandbook.pdf');
    assert.equal(result.mimeType, 'application/pdf');
    assert.equal(result.byteLength, pdfBytes.byteLength);
    assert.deepEqual(Array.from(result.bytes), Array.from(pdfBytes));
  });

  it('rejects empty binary downloads', async () => {
    globalThis.fetch = (async () =>
      new Response(new Uint8Array(0), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        postBinary({
          path: 'http://localhost:8787/api/sharepoint/brandbooks/download',
          body: { fileId: 'abc' },
          fallbackErrorMessage: 'Downloaden mislukt.',
        }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.match((error as ApiClientError).message, /leeg/i);
        return true;
      },
    );
  });

  it('rejects JSON mistaken for a PDF body', async () => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'nee' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await assert.rejects(
      () =>
        postBinary({
          path: 'http://localhost:8787/api/sharepoint/brandbooks/download',
          body: { fileId: 'abc' },
          fallbackErrorMessage: 'Downloaden mislukt.',
        }),
      (error: unknown) => {
        assert.ok(error instanceof ApiClientError);
        assert.match((error as ApiClientError).message, /foutresponse|MIME|PDF/i);
        return true;
      },
    );
  });
});
