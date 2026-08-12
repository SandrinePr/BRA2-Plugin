import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasPdfMagicHeader } from '../src/services/pdf/magic.ts';

describe('PDF magic header', () => {
  it('accepts bytes starting with %PDF', () => {
    assert.equal(
      hasPdfMagicHeader(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])),
      true,
    );
  });

  it('rejects empty or non-PDF payloads', () => {
    assert.equal(hasPdfMagicHeader(new Uint8Array(0)), false);
    assert.equal(
      hasPdfMagicHeader(new Uint8Array([0x7b, 0x22, 0x65, 0x72])),
      false,
    );
  });
});
