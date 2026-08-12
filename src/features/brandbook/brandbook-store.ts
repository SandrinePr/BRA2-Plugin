import type { BrandAnalysisResult } from '../../../shared/brand-analysis';
import type { BrandbookPdfExtract } from '../../services/pdf';

/**
 * In-memory brandbook data for the current plugin session only.
 */

let lastExtract: BrandbookPdfExtract | null = null;
let lastAnalysis: BrandAnalysisResult | null = null;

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

export function clearBrandbookSession(): void {
  lastExtract = null;
  lastAnalysis = null;
}
