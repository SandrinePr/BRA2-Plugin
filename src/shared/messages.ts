/**
 * Shared message contracts between the plugin sandbox and the UI iframe.
 */

import type { BrandAnalysisResult } from '../../shared/brand-analysis';
import type { BusinessCardPlan } from '../../shared/business-card';
import type { CampaignVisualPack } from '../../shared/campaign-visual';
import type { HomepageConceptPlan } from '../../shared/homepage-plan';
import type { SocialMediaPack } from '../../shared/social-post';
import type { WebsiteConceptPlan } from '../../shared/website-concept-plan';

export type BrandbookExtractSummary = {
  fileName: string;
  pageCount: number;
  characterCount: number;
  hasText: boolean;
};

export type PluginToUiMessage =
  | { type: 'PLUGIN_READY' }
  | {
      type: 'GENERATE_TEST_DESIGN_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_TEST_DESIGN_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_HOMEPAGE_CONCEPT_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_HOMEPAGE_CONCEPT_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_WEBSITE_CONCEPT_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_WEBSITE_CONCEPT_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_WEBSITE_CONCEPT_PROGRESS';
      current: number;
      total: number;
      pageTitle: string;
    }
  | {
      type: 'GENERATE_AI_HOMEPAGE_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_AI_HOMEPAGE_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_SOCIAL_POST_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_SOCIAL_POST_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_CAMPAIGN_VISUAL_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_CAMPAIGN_VISUAL_FAILED';
      error: string;
    }
  | {
      type: 'GENERATE_BUSINESS_CARD_SUCCESS';
      frameName: string;
    }
  | {
      type: 'GENERATE_BUSINESS_CARD_FAILED';
      error: string;
    };

export type UiToPluginMessage =
  | {
      type: 'BRANDBOOK_SELECTED';
      fileName: string;
    }
  | {
      type: 'BRANDBOOK_EXTRACTED';
      summary: BrandbookExtractSummary;
    }
  | {
      type: 'BRANDBOOK_EXTRACT_FAILED';
      fileName: string;
      error: string;
    }
  | {
      type: 'BRANDBOOK_ANALYZED';
      brandName: string;
    }
  | {
      type: 'BRANDBOOK_ANALYZE_FAILED';
      fileName: string;
      error: string;
    }
  | {
      type: 'GENERATE_TEST_DESIGN';
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_HOMEPAGE_CONCEPT';
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_WEBSITE_CONCEPT';
      plan: WebsiteConceptPlan;
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_AI_HOMEPAGE';
      plan: HomepageConceptPlan;
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_SOCIAL_POST';
      plan: SocialMediaPack;
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_CAMPAIGN_VISUAL';
      plan: CampaignVisualPack;
      analysis: BrandAnalysisResult;
    }
  | {
      type: 'GENERATE_BUSINESS_CARD';
      plan: BusinessCardPlan;
      analysis: BrandAnalysisResult;
    };

export function isUiToPluginMessage(value: unknown): value is UiToPluginMessage {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const message = value as { type?: unknown };
  return (
    message.type === 'BRANDBOOK_SELECTED' ||
    message.type === 'BRANDBOOK_EXTRACTED' ||
    message.type === 'BRANDBOOK_EXTRACT_FAILED' ||
    message.type === 'BRANDBOOK_ANALYZED' ||
    message.type === 'BRANDBOOK_ANALYZE_FAILED' ||
    message.type === 'GENERATE_TEST_DESIGN' ||
    message.type === 'GENERATE_HOMEPAGE_CONCEPT' ||
    message.type === 'GENERATE_WEBSITE_CONCEPT' ||
    message.type === 'GENERATE_AI_HOMEPAGE' ||
    message.type === 'GENERATE_SOCIAL_POST' ||
    message.type === 'GENERATE_CAMPAIGN_VISUAL' ||
    message.type === 'GENERATE_BUSINESS_CARD'
  );
}

export function isPluginToUiMessage(value: unknown): value is PluginToUiMessage {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const message = value as { type?: unknown };
  return (
    message.type === 'PLUGIN_READY' ||
    message.type === 'GENERATE_TEST_DESIGN_SUCCESS' ||
    message.type === 'GENERATE_TEST_DESIGN_FAILED' ||
    message.type === 'GENERATE_HOMEPAGE_CONCEPT_SUCCESS' ||
    message.type === 'GENERATE_HOMEPAGE_CONCEPT_FAILED' ||
    message.type === 'GENERATE_WEBSITE_CONCEPT_SUCCESS' ||
    message.type === 'GENERATE_WEBSITE_CONCEPT_FAILED' ||
    message.type === 'GENERATE_WEBSITE_CONCEPT_PROGRESS' ||
    message.type === 'GENERATE_AI_HOMEPAGE_SUCCESS' ||
    message.type === 'GENERATE_AI_HOMEPAGE_FAILED' ||
    message.type === 'GENERATE_SOCIAL_POST_SUCCESS' ||
    message.type === 'GENERATE_SOCIAL_POST_FAILED' ||
    message.type === 'GENERATE_CAMPAIGN_VISUAL_SUCCESS' ||
    message.type === 'GENERATE_CAMPAIGN_VISUAL_FAILED' ||
    message.type === 'GENERATE_BUSINESS_CARD_SUCCESS' ||
    message.type === 'GENERATE_BUSINESS_CARD_FAILED'
  );
}
