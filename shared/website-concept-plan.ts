/**
 * Shared Website Concept plan contracts (plugin ↔ backend).
 * Claude selects brand-appropriate pages; each page renders as its own Figma frame.
 */

import type { BrandAnalysisResult } from './brand-analysis';
import type {
  HomepageConceptPlan,
  HomepageDesignDirection,
  HomepageNavItem,
  HomepageSection,
} from './homepage-plan';

export type WebsitePagePlan = {
  /** Brand-specific page identifier chosen by Claude (e.g. home, about, menu, contact). */
  pageKey: string;
  pageTitle: string;
  /** One sentence: what this page must achieve for the visitor. */
  pagePurpose: string;
  pageSummary: string;
  sections: HomepageSection[];
};

export type WebsiteConceptPlan = {
  conceptName: string;
  conceptSummary: string;
  designDirection: HomepageDesignDirection;
  navigation: HomepageNavItem[];
  pages: WebsitePagePlan[];
  warnings: string[];
  missingInformation: string[];
};

export type GenerateWebsiteConceptRequest = {
  analysis: BrandAnalysisResult;
  fileName?: string;
};

export type GenerateWebsiteConceptSuccessResponse = {
  plan: WebsiteConceptPlan;
};

export type GenerateWebsiteConceptErrorResponse = {
  error: string;
};

/** Minimum pages per site (inclusive). */
export const WEBSITE_CONCEPT_MIN_PAGES = 3;

/** Maximum pages per site (inclusive). Kept at 5 for reliable build time. */
export const WEBSITE_CONCEPT_MAX_PAGES = 5;

export function pagePlanToHomepagePlan(
  site: WebsiteConceptPlan,
  page: WebsitePagePlan,
): HomepageConceptPlan {
  return {
    conceptName: `${site.conceptName.trim()} – ${page.pageTitle.trim()}`.trim(),
    conceptSummary: [page.pagePurpose.trim(), page.pageSummary.trim()]
      .filter(Boolean)
      .join(' — '),
    designDirection: site.designDirection,
    navigation: site.navigation,
    sections: page.sections,
    warnings: site.warnings,
    missingInformation: site.missingInformation,
  };
}
