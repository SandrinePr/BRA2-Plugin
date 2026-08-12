import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { selectPageNumbersForVision } from '../src/services/pdf/render-pages.ts';

describe('selectPageNumbersForVision', () => {
  it('returns all pages when under the cap', () => {
    assert.deepEqual(selectPageNumbersForVision(5, 18), [1, 2, 3, 4, 5]);
  });

  it('samples long brandbooks and always keeps front and back pages', () => {
    const pages = selectPageNumbersForVision(23, 18);
    assert.equal(pages.length, 18);
    assert.ok(pages.includes(1));
    assert.ok(pages.includes(2));
    assert.ok(pages.includes(3));
    assert.ok(pages.includes(4));
    assert.ok(pages.includes(22));
    assert.ok(pages.includes(23));
    assert.deepEqual(pages, [...pages].sort((a, b) => a - b));
  });
});
