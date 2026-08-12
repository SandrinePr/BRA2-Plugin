import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import type {
  CampaignVisualFormat,
  CampaignVisualLayoutVariant,
  CampaignVisualPlan,
  CampaignVisualPack,
} from '../../../../shared/campaign-visual';
import {
  normalizeCampaignVisualLayoutVariant,
  resolveCampaignFormatSize,
} from '../../../../shared/campaign-visual';
import {
  appendAutoLayoutChild,
  createAutoLayoutFrame,
} from '../helpers/auto-layout';
import { resolveBrandTheme, type BrandTheme } from '../helpers/brand-theme';
import { createButton, createImagePlaceholder } from '../helpers/button';
import {
  STRUCTURAL,
  type RgbColor,
  type UsableBrandColor,
} from '../helpers/colors';
import { ensureFontStyle } from '../helpers/fonts';
import { shortImageLabel } from '../helpers/short-image-label';
import { createText } from '../helpers/text';
import {
  resolveColorReference,
  resolveFillColor,
  resolveTextColor,
} from '../ai-homepage/color-refs';

export type BuiltCampaignVisual = {
  frame: FrameNode;
  frameName: string;
};

/**
 * Builds one Meta paid ad frame — commercial, distinct from organic social.
 */
export async function buildCampaignVisualFrame(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
): Promise<BuiltCampaignVisual> {
  const theme = await resolveBrandTheme(analysis);
  const layoutVariant = normalizeCampaignVisualLayoutVariant(plan.layoutVariant);
  const { width, height } = resolveCanvasSize(plan);
  const frameName = buildFrameName(plan, theme);

  const frame = await buildAdFrame(plan, analysis, theme, layoutVariant, width, height);
  frame.name = frameName;
  return { frame, frameName };
}

/**
 * Builds every variant in a campaign visual pack.
 */
export async function buildCampaignVisualPackFrames(
  pack: CampaignVisualPack,
  analysis: BrandAnalysisResult,
): Promise<{ frames: FrameNode[]; frameName: string }> {
  const theme = await resolveBrandTheme(analysis);
  const frames: FrameNode[] = [];

  for (const variant of pack.variants) {
    const built = await buildCampaignVisualFrame(variant, analysis);
    frames.push(built.frame);
  }

  const frameName =
    pack.conceptName.trim() ||
    (theme.brandName ? `${theme.brandName} – Meta Campaign Pack` : 'Meta Campaign Pack');

  return { frames, frameName };
}

async function buildAdFrame(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  layoutVariant: CampaignVisualLayoutVariant,
  width: number,
  height: number,
): Promise<FrameNode> {
  switch (layoutVariant) {
    case 'centered-offer':
      return buildCenteredOffer(plan, analysis, theme, width, height);
    case 'full-bleed-cta':
      return buildFullBleedCta(plan, analysis, theme, width, height);
    case 'product-hero':
      return buildProductHero(plan, analysis, theme, width, height);
    case 'urgency-banner':
      return buildUrgencyBanner(plan, analysis, theme, width, height);
    case 'copy-left-image-right':
    default:
      return buildCopyLeftImageRight(plan, analysis, theme, width, height);
  }
}

/** Classic paid ad split: USP + headline + CTA left, visual right. */
async function buildCopyLeftImageRight(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(plan.textColorReference, analysis, background);
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'campaign');
  const headingSize = campaignHeadingSize(width, height, plan.format);
  const mediaWidth = Math.round(width * 0.46);

  const root = createAdRoot(background, width, height);
  root.layoutMode = 'HORIZONTAL';
  root.itemSpacing = 0;
  root.paddingLeft = 36;
  root.paddingRight = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.counterAxisAlignItems = 'CENTER';

  const copy = createAutoLayoutFrame({
    name: 'Advertentie copy',
    direction: 'VERTICAL',
    gap: 16,
    fill: null,
    stretch: true,
    grow: 1,
    padding: { top: 32, right: 24, bottom: 32, left: 8 },
    primaryAlign: 'SPACE_BETWEEN',
  });
  appendAutoLayoutChild(root, copy);

  const top = createAutoLayoutFrame({
    name: 'Boodschap',
    direction: 'VERTICAL',
    gap: 12,
    fill: null,
    stretch: true,
  });
  top.appendChild(await buildBrandMark(theme, textColor));
  top.appendChild(await buildAdCopy(plan, theme, textColor, accent, false, headingSize));
  copy.appendChild(top);

  copy.appendChild(await buildStrongCta(plan, theme, accent));

  const media = await createImagePlaceholder({
    width: mediaWidth,
    height,
    label,
    fill: theme.primary ? soften(theme.primary.rgb, 0.7) : STRUCTURAL.surface,
    textCandidates: [textColor],
  });
  media.cornerRadius = 0;
  root.appendChild(media);
  return root;
}

/** Centered hook + headline + strong CTA. */
async function buildCenteredOffer(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    theme.primary ? soften(theme.primary.rgb, 0.82) : STRUCTURAL.surface,
  );
  const textColor = resolveTextColor(plan.textColorReference, analysis, background);
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const headingSize = campaignHeadingSize(width, height, plan.format) + 4;

  const root = createAdRoot(background, width, height);
  root.primaryAxisAlignItems = 'CENTER';
  root.counterAxisAlignItems = 'CENTER';
  root.itemSpacing = 18;
  root.paddingTop = 40;
  root.paddingBottom = 40;
  root.paddingLeft = 48;
  root.paddingRight = 48;

  root.appendChild(await buildBrandMark(theme, textColor, true));
  root.appendChild(await buildAdCopy(plan, theme, textColor, accent, true, headingSize));
  root.appendChild(await buildStrongCta(plan, theme, accent));
  return root;
}

/** Dark/soft photo base + overlay copy + prominent CTA. */
async function buildFullBleedCta(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const photoBase =
    resolveColorReference(plan.backgroundColorReference, analysis)?.rgb ??
    theme.primary?.rgb ??
    STRUCTURAL.text;
  const background = soften(photoBase, 0.2);
  const textColor = resolveTextColor(plan.textColorReference, analysis, background);
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'campaign');
  const headingSize = campaignHeadingSize(width, height, plan.format);
  const isPortrait = height > width * 1.15;

  if (isPortrait) {
    const root = createAdRoot(background, width, height);
    root.layoutMode = 'VERTICAL';
    root.itemSpacing = 0;
    root.paddingTop = 0;
    root.paddingBottom = 0;
    root.paddingLeft = 0;
    root.paddingRight = 0;
    root.primaryAxisAlignItems = 'MAX';

    const photo = await createImagePlaceholder({
      width,
      height: Math.round(height * 0.58),
      label,
      fill: soften(photoBase, 0.06),
      textCandidates: [textColor, STRUCTURAL.pageBackground],
    });
    photo.cornerRadius = 0;
    photo.layoutGrow = 1;
    appendAutoLayoutChild(root, photo);

    const band = createAutoLayoutFrame({
      name: 'Overlay CTA band',
      direction: 'VERTICAL',
      gap: 16,
      stretch: true,
      padding: { top: 28, right: 36, bottom: 36, left: 36 },
      fill: background,
    });
    appendAutoLayoutChild(root, band);
    band.appendChild(await buildBrandMark(theme, textColor));
    band.appendChild(await buildAdCopy(plan, theme, textColor, accent, false, headingSize));
    band.appendChild(await buildStrongCta(plan, theme, accent));
    return root;
  }

  const root = createAdRoot(background, width, height);
  root.layoutMode = 'HORIZONTAL';
  root.itemSpacing = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;

  const copy = createAutoLayoutFrame({
    name: 'Advertentie copy',
    direction: 'VERTICAL',
    gap: 16,
    fill: background,
    stretch: true,
    grow: 1,
    padding: { top: 32, right: 32, bottom: 32, left: 40 },
    primaryAlign: 'CENTER',
  });
  appendAutoLayoutChild(root, copy);
  copy.appendChild(await buildBrandMark(theme, textColor));
  copy.appendChild(await buildAdCopy(plan, theme, textColor, accent, false, headingSize));
  copy.appendChild(await buildStrongCta(plan, theme, accent));

  const media = await createImagePlaceholder({
    width: Math.round(width * 0.48),
    height,
    label,
    fill: soften(photoBase, 0.05),
    textCandidates: [textColor],
  });
  media.cornerRadius = 0;
  root.appendChild(media);
  return root;
}

/** Large product visual + compact copy bar with CTA. */
async function buildProductHero(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(plan.textColorReference, analysis, background);
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'campaign');
  const headingSize = Math.max(28, campaignHeadingSize(width, height, plan.format) - 6);
  const barHeight = Math.round(Math.min(height * 0.34, 220));
  const mediaHeight = Math.max(height - barHeight, Math.round(height * 0.6));

  const root = createAdRoot(background, width, height);
  root.layoutMode = 'VERTICAL';
  root.itemSpacing = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;

  const media = await createImagePlaceholder({
    width,
    height: mediaHeight,
    label,
    fill: theme.primary ? soften(theme.primary.rgb, 0.68) : STRUCTURAL.surface,
    textCandidates: [textColor],
  });
  media.cornerRadius = 0;
  media.layoutGrow = 1;
  appendAutoLayoutChild(root, media);

  const bar = createAutoLayoutFrame({
    name: 'Copy bar',
    direction: 'HORIZONTAL',
    gap: 20,
    stretch: true,
    counterAlign: 'CENTER',
    primaryAlign: 'SPACE_BETWEEN',
    padding: { top: 20, right: 28, bottom: 20, left: 28 },
    fill: background,
  });
  appendAutoLayoutChild(root, bar);

  const copy = createAutoLayoutFrame({
    name: 'Compact copy',
    direction: 'VERTICAL',
    gap: 8,
    fill: null,
    grow: 1,
    stretch: true,
  });
  appendAutoLayoutChild(bar, copy);
  copy.appendChild(await buildBrandMark(theme, textColor));
  copy.appendChild(
    await buildAdCopy(plan, theme, textColor, accent, false, headingSize, 70),
  );

  bar.appendChild(await buildStrongCta(plan, theme, accent));
  return root;
}

/** Compact commercial banner — hook + CTA dominant. */
async function buildUrgencyBanner(
  plan: CampaignVisualPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    theme.primary?.rgb ?? STRUCTURAL.surface,
  );
  const textColor = resolveTextColor(plan.textColorReference, analysis, background);
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const headingSize = campaignHeadingSize(width, height, plan.format);
  const isWide = width >= height * 1.4;

  const root = createAdRoot(background, width, height);
  root.itemSpacing = 16;
  root.paddingTop = 24;
  root.paddingBottom = 24;
  root.paddingLeft = 28;
  root.paddingRight = 28;
  root.counterAxisAlignItems = 'CENTER';

  if (isWide) {
    root.layoutMode = 'HORIZONTAL';
    root.primaryAxisAlignItems = 'SPACE_BETWEEN';

    const left = createAutoLayoutFrame({
      name: 'Urgentie copy',
      direction: 'VERTICAL',
      gap: 10,
      fill: null,
      grow: 1,
      stretch: true,
      primaryAlign: 'CENTER',
    });
    appendAutoLayoutChild(root, left);
    left.appendChild(await buildBrandMark(theme, textColor));
    left.appendChild(
      await buildAdCopy(plan, theme, textColor, accent, false, headingSize, 60, true),
    );

    root.appendChild(await buildStrongCta(plan, theme, accent));
    return root;
  }

  root.layoutMode = 'VERTICAL';
  root.primaryAxisAlignItems = 'CENTER';
  root.counterAxisAlignItems = 'CENTER';
  root.appendChild(await buildBrandMark(theme, textColor, true));
  root.appendChild(
    await buildAdCopy(plan, theme, textColor, accent, true, headingSize, 60, true),
  );
  root.appendChild(await buildStrongCta(plan, theme, accent));
  return root;
}

async function buildBrandMark(
  theme: BrandTheme,
  textColor: RgbColor,
  centered = false,
): Promise<FrameNode> {
  const row = createAutoLayoutFrame({
    name: 'Logo',
    direction: 'HORIZONTAL',
    fill: null,
    primaryAlign: centered ? 'CENTER' : 'MIN',
    counterAlign: 'CENTER',
    stretch: true,
  });
  row.appendChild(
    await createText({
      characters: theme.brandName.trim() || 'Logo',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 15,
      color: textColor,
      name: 'Merknaam',
    }),
  );
  return row;
}

async function buildAdCopy(
  plan: CampaignVisualPlan,
  theme: BrandTheme,
  textColor: RgbColor,
  accent: UsableBrandColor | null,
  centered: boolean,
  headingSize: number,
  bodyMax = 90,
  hookDominant = false,
): Promise<FrameNode> {
  const stack = createAutoLayoutFrame({
    name: 'Copy',
    direction: 'VERTICAL',
    gap: 8,
    fill: null,
    stretch: true,
    counterAlign: centered ? 'CENTER' : 'MIN',
  });

  const { eyebrow, heading, body, hook } = plan.content;

  if (hook.trim()) {
    const node = await createText({
      characters: hook.trim().toUpperCase(),
      font: await ensureFontStyle(theme.bodyFont, 'Bold'),
      size: hookDominant ? 14 : 13,
      color: accent?.rgb ?? textColor,
      name: 'Hook',
    });
    node.letterSpacing = { unit: 'PIXELS', value: 1.2 };
    if (centered) node.textAlignHorizontal = 'CENTER';
    stack.appendChild(node);
  }

  if (eyebrow.trim()) {
    const node = await createText({
      characters: eyebrow.trim().toUpperCase(),
      font: await ensureFontStyle(theme.bodyFont, 'Medium'),
      size: 12,
      color: accent?.rgb ?? textColor,
      name: 'USP',
    });
    node.letterSpacing = { unit: 'PIXELS', value: 1.4 };
    if (centered) node.textAlignHorizontal = 'CENTER';
    stack.appendChild(node);
  }

  if (heading.trim()) {
    const node = await createText({
      characters: heading.trim(),
      font: theme.titleFont,
      size: headingSize,
      color: textColor,
      name: 'Advertentie headline',
    });
    if (centered) node.textAlignHorizontal = 'CENTER';
    node.layoutAlign = 'STRETCH';
    node.textAutoResize = 'HEIGHT';
    node.lineHeight = { unit: 'PERCENT', value: 102 };
    stack.appendChild(node);
    node.layoutSizingHorizontal = 'FILL';
  }

  if (body.trim() && !hookDominant) {
    const short =
      body.trim().length > bodyMax
        ? `${body.trim().slice(0, bodyMax - 3)}…`
        : body.trim();
    const node = await createText({
      characters: short,
      font: theme.bodyFont,
      size: 15,
      color: textColor,
      name: 'Body',
    });
    if (centered) node.textAlignHorizontal = 'CENTER';
    node.layoutAlign = 'STRETCH';
    node.textAutoResize = 'HEIGHT';
    stack.appendChild(node);
    node.layoutSizingHorizontal = 'FILL';
  }

  return stack;
}

async function buildStrongCta(
  plan: CampaignVisualPlan,
  theme: BrandTheme,
  accent: UsableBrandColor | null,
): Promise<FrameNode> {
  return createButton({
    label: plan.content.cta.trim() || 'Meer info',
    font: theme.titleFont,
    fill: accent ?? theme.primary,
    name: 'Advertentie CTA',
  });
}

function createAdRoot(
  background: RgbColor,
  width: number,
  height: number,
): FrameNode {
  return createAutoLayoutFrame({
    name: 'Meta Campaign',
    direction: 'VERTICAL',
    width,
    height,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    gap: 12,
    padding: 32,
    fill: background,
  });
}

function buildFrameName(plan: CampaignVisualPlan, theme: BrandTheme): string {
  const base =
    plan.conceptName.trim() ||
    (theme.brandName ? `${theme.brandName} – Meta Campaign` : 'Meta Campaign');
  const label = plan.variantLabel.trim();
  return label ? `${base} – ${label}` : base;
}

function resolveCanvasSize(plan: CampaignVisualPlan): {
  width: number;
  height: number;
} {
  const fallback = resolveCampaignFormatSize(plan.format);
  const width = Number.isFinite(plan.width) && plan.width > 0 ? plan.width : fallback.width;
  const height =
    Number.isFinite(plan.height) && plan.height > 0 ? plan.height : fallback.height;
  return { width, height };
}

function campaignHeadingSize(
  width: number,
  height: number,
  format: CampaignVisualFormat,
): number {
  if (format === 'story-ad' || height >= 1600) return 48;
  if (format === 'feed-ad' || format === 'carousel-card') return 40;
  if (height <= 640 && width >= 1000) return 36;
  if (Math.min(width, height) >= 1080) return 42;
  return 38;
}

function soften(color: RgbColor, amount: number): RgbColor {
  return {
    r: color.r + (1 - color.r) * amount,
    g: color.g + (1 - color.g) * amount,
    b: color.b + (1 - color.b) * amount,
  };
}
