import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { BrandbookPdfExtract } from '../../services/pdf';
import {
  SOCIAL_MEDIA_DEFAULT_COUNTS,
  normalizeSocialMediaSettings,
  type SocialMediaCounts,
  type SocialMediaSettings,
} from '../../../shared/social-post';

/**
 * In-memory brandbook data for the current plugin session only.
 */

let lastExtract: BrandbookPdfExtract | null = null;
let lastAnalysis: BrandAnalysisResult | null = null;
let socialMediaSettings: SocialMediaSettings = normalizeSocialMediaSettings({
  counts: { ...SOCIAL_MEDIA_DEFAULT_COUNTS },
});

export function setLastBrandbookExtract(extract: BrandbookPdfExtract | null): void {
  lastExtract = extract;
}

export function getLastBrandbookExtract(): BrandbookPdfExtract | null {
  return lastExtract;
}

export function setLastBrandAnalysis(analysis: BrandAnalysisResult | null): void {
  lastAnalysis = analysis;
}

export function getLastBrandAnalysis(): BrandAnalysisResult | null {
  return lastAnalysis;
}

export function setSocialMediaSettings(settings: SocialMediaSettings): void {
  socialMediaSettings = normalizeSocialMediaSettings(settings);
}

export function getSocialMediaSettings(): SocialMediaSettings {
  return normalizeSocialMediaSettings(socialMediaSettings);
}

export function getSocialMediaCounts(): SocialMediaCounts {
  return { ...getSocialMediaSettings().counts };
}

export function setSocialMediaCounts(counts: SocialMediaCounts): void {
  socialMediaSettings = normalizeSocialMediaSettings({ counts });
}

export function resetSocialMediaSettings(): void {
  socialMediaSettings = normalizeSocialMediaSettings({
    counts: { ...SOCIAL_MEDIA_DEFAULT_COUNTS },
  });
}

export function clearBrandbookSession(): void {
  lastExtract = null;
  lastAnalysis = null;
  resetSocialMediaSettings();
}
