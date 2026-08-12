/**
 * Shared Business Card plan contracts (plugin ↔ backend).
 */

import type { BrandAnalysisResult } from './brand-analysis';

export const BUSINESS_CARD_WIDTH = 780;
export const BUSINESS_CARD_HEIGHT = 450;

export const BUSINESS_CARD_LAYOUT_VARIANTS = [
  'classic-left',
  'centered-minimal',
  'split-brand',
] as const;

export type BusinessCardLayoutVariant = (typeof BUSINESS_CARD_LAYOUT_VARIANTS)[number];

export type BusinessCardDesignDirection = {
  style: string;
  composition: string;
  typographyApproach: string;
  colorApproach: string;
};

export type BusinessCardContact = {
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  tagline: string;
};

export type BusinessCardSidePlan = {
  side: 'front' | 'back';
  layoutVariant: BusinessCardLayoutVariant;
  contact: BusinessCardContact;
  backgroundColorReference: string;
  textColorReference: string;
  accentColorReference: string;
  logoPlacement: string;
  imageBrief: string;
  footerNote: string;
};

export type BusinessCardPlan = {
  conceptName: string;
  conceptSummary: string;
  width: number;
  height: number;
  designDirection: BusinessCardDesignDirection;
  front: BusinessCardSidePlan;
  back: BusinessCardSidePlan;
  warnings: string[];
  missingInformation: string[];
};

export type GenerateBusinessCardRequest = {
  analysis: BrandAnalysisResult;
  fileName?: string;
};

export type GenerateBusinessCardSuccessResponse = {
  plan: BusinessCardPlan;
};

export type GenerateBusinessCardErrorResponse = {
  error: string;
};

export function normalizeBusinessCardLayoutVariant(value: string): BusinessCardLayoutVariant {
  const normalized = value.trim().toLowerCase();
  if (
    normalized === 'classic-left' ||
    normalized === 'centered-minimal' ||
    normalized === 'split-brand'
  ) {
    return normalized;
  }
  return 'classic-left';
}
