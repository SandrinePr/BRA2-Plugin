/**
 * Simulates homepage Auto Layout geometry without the Figma API.
 * Used to verify consecutive renders stay stable (no Claude, no Figma).
 */

import type { HomepageConceptPlan } from '../../../../shared/homepage-plan';
import type { HomepageSection } from '../../../../shared/homepage-plan';
import {
  computeCardWidths,
  expectedSectionContentWidth,
  PAGE_WIDTH,
  PAD_X,
  DEFAULT_CARD_GAP,
} from './layout-math';
import { cloneJson } from './render-context';

export type SimulatedHomepageLayout = {
  runId: number;
  rootWidth: number;
  sections: Array<{
    name: string;
    type: string;
    width: number;
    cards: number[];
  }>;
};

/**
 * Projects the widths the renderer must produce for a plan.
 * Safe to call repeatedly with the same JSON — clones input, no shared state.
 */
export function simulateHomepageLayout(
  plan: HomepageConceptPlan,
  runId: number,
): SimulatedHomepageLayout {
  const planCopy = cloneJson(plan);
  const sectionWidth = PAGE_WIDTH; // after FILL into FIXED 1440 root
  const contentWidth = expectedSectionContentWidth();

  return {
    runId,
    rootWidth: PAGE_WIDTH,
    sections: planCopy.sections.map((section: HomepageSection) => {
      let cards: number[] = [];
      if (section.type === 'cards' || section.type === 'intro') {
        const count =
          section.items.length > 0
            ? Math.min(section.items.length, 3)
            : section.type === 'cards'
              ? 3
              : 0;
        if (count > 0) {
          cards = computeCardWidths(count, {
            gap: DEFAULT_CARD_GAP,
            featuredFirst: section.layoutVariant === 'featured-first',
          });
        }
      }
      if (section.type === 'cards' && section.layoutVariant === 'horizontal-list') {
        const n = Math.min(Math.max(section.items.length, 1), 4);
        cards = Array.from({ length: n }, () => contentWidth);
      }
      return {
        name: section.id || section.type,
        type: section.type,
        width: sectionWidth,
        cards,
      };
    }),
  };
}

export function assertSimulatedLayoutHealthy(layout: SimulatedHomepageLayout): string[] {
  const issues: string[] = [];
  if (layout.rootWidth < 1200) {
    issues.push(`root too narrow: ${layout.rootWidth}`);
  }
  for (const section of layout.sections) {
    if (section.width < layout.rootWidth * 0.9) {
      issues.push(`section ${section.name} too narrow: ${section.width}`);
    }
    for (const cardWidth of section.cards) {
      if (cardWidth < 220) {
        issues.push(`card in ${section.name} too narrow: ${cardWidth}`);
      }
      if (cardWidth < 240) {
        issues.push(`card text column in ${section.name} under 240: ${cardWidth}`);
      }
    }
  }
  return issues;
}

export { PAGE_WIDTH, PAD_X };
