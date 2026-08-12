/**
 * Local homepage renderer regression tests — no Claude, no Figma API.
 * Loads one saved generation JSON and "renders" (simulates) it 3× in a row.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import type { BrandAnalysisResult } from '../shared/brand-analysis.ts';
import type { HomepageConceptPlan } from '../shared/homepage-plan.ts';
import { computeCardWidths, PAGE_WIDTH } from '../src/features/generation/ai-homepage/layout-math.ts';
import {
  beginHomepageRenderContext,
  cloneJson,
  endHomepageRenderContext,
  getHomepageRenderContext,
} from '../src/features/generation/ai-homepage/render-context.ts';
import {
  assertSimulatedLayoutHealthy,
  simulateHomepageLayout,
} from '../src/features/generation/ai-homepage/simulate-layout.ts';

const here = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(here, 'fixtures', 'homepage-generation.json');

type Fixture = {
  analysis: BrandAnalysisResult;
  plan: HomepageConceptPlan;
};

function loadFixture(): Fixture {
  return JSON.parse(readFileSync(fixturePath, 'utf8')) as Fixture;
}

describe('homepage layout math', () => {
  it('keeps cards at least 240px inside a 1440 frame', () => {
    const widths = computeCardWidths(3);
    assert.equal(widths.length, 3);
    for (const width of widths) {
      assert.ok(width >= 240, `card width ${width} < 240`);
    }
    const sumGaps = 24 * 2;
    const sumCards = widths.reduce((a, b) => a + b, 0);
    assert.ok(sumCards + sumGaps <= PAGE_WIDTH - 80 * 2 + 2);
  });

  it('cloneJson isolates mutations between runs', () => {
    const fixture = loadFixture();
    const a = cloneJson(fixture.plan);
    const b = cloneJson(fixture.plan);
    a.sections[0].heading = 'MUTATED';
    assert.notEqual(a.sections[0].heading, b.sections[0].heading);
    assert.equal(b.sections[0].heading, fixture.plan.sections[0].heading);
  });
});

describe('homepage renderer — 3 consecutive runs (no Claude)', () => {
  it('produces a healthy full-width layout on each of 3 runs without state leakage', () => {
    const fixture = loadFixture();
    const originalPlan = cloneJson(fixture.plan);
    const results = [];

    for (let run = 1; run <= 3; run += 1) {
      beginHomepageRenderContext();
      try {
        assert.ok(getHomepageRenderContext(), `run ${run} missing context`);
        const layout = simulateHomepageLayout(fixture.plan, run);
        // Mutate the returned layout object to prove the next run does not reuse it.
        layout.rootWidth = 1;
        layout.sections[0].width = 1;
        // Re-simulate from the same fixture JSON for the assertion snapshot.
        const clean = simulateHomepageLayout(fixture.plan, run);
        const issues = assertSimulatedLayoutHealthy(clean);
        assert.deepEqual(
          issues,
          [],
          `run ${run} layout issues:\n${issues.join('\n')}`,
        );
        assert.equal(clean.rootWidth, 1440);
        for (const section of clean.sections) {
          assert.ok(
            section.width >= 1440 * 0.9,
            `run ${run} section ${section.name} width ${section.width}`,
          );
          for (const card of section.cards) {
            assert.ok(card >= 220, `run ${run} card ${card}`);
          }
        }
        results.push({
          runId: clean.runId,
          rootWidth: clean.rootWidth,
          sectionWidths: clean.sections.map((s) => s.width),
          cardWidths: clean.sections.find((s) => s.type === 'cards')?.cards ?? [],
        });
      } finally {
        endHomepageRenderContext();
        assert.equal(getHomepageRenderContext(), null, `run ${run} context leak`);
      }
    }

    assert.equal(results.length, 3);
    // All three runs must agree on geometry (deterministic, no leakage).
    assert.deepEqual(results[0].sectionWidths, results[1].sectionWidths);
    assert.deepEqual(results[1].sectionWidths, results[2].sectionWidths);
    assert.deepEqual(results[0].cardWidths, results[1].cardWidths);
    assert.deepEqual(results[1].cardWidths, results[2].cardWidths);
    // Original fixture plan must remain untouched.
    assert.deepEqual(fixture.plan, originalPlan);
  });
});
