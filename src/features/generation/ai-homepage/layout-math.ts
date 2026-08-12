/**
 * Pure homepage layout math (no Figma API).
 * Used by the renderer and by local Node tests.
 */

export const PAGE_WIDTH = 1440;
export const PAD_X = 80;
export const DEFAULT_CARD_GAP = 24;

/** Equal / featured card widths inside the 1440 page content area. */
export function computeCardWidths(
  count: number,
  options?: {
    pageWidth?: number;
    padX?: number;
    gap?: number;
    featuredFirst?: boolean;
  },
): number[] {
  const pageWidth = options?.pageWidth ?? PAGE_WIDTH;
  const padX = options?.padX ?? PAD_X;
  const gap = options?.gap ?? DEFAULT_CARD_GAP;
  const n = Math.max(1, count);
  const inner = pageWidth - padX * 2;
  const gaps = gap * Math.max(0, n - 1);

  if (options?.featuredFirst && n >= 2) {
    const units = 1.4 + (n - 1);
    const unit = (inner - gaps) / units;
    return [
      Math.max(240, Math.floor(unit * 1.4)),
      ...Array.from({ length: n - 1 }, () => Math.max(240, Math.floor(unit))),
    ];
  }

  const width = Math.max(240, Math.floor((inner - gaps) / n));
  return Array.from({ length: n }, () => width);
}

export function expectedSectionContentWidth(
  pageWidth = PAGE_WIDTH,
  padX = PAD_X,
): number {
  return pageWidth - padX * 2;
}
