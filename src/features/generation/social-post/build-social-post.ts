import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import type {
  SocialPostFormat,
  SocialPostLayoutVariant,
  SocialPostPlan,
  SocialMediaPack,
} from '../../../../shared/social-post';
import {
  normalizeSocialPostLayoutVariant,
  resolveSocialFormatSize,
} from '../../../../shared/social-post';
import {
  appendAutoLayoutChild,
  createAutoLayoutFrame,
} from '../helpers/auto-layout';
import { resolveSocialBrandTheme } from './resolve-social-theme';
import { createButton, createImagePlaceholder } from '../helpers/button';
import {
  STRUCTURAL,
  type RgbColor,
  type UsableBrandColor,
} from '../helpers/colors';
import { ensureFontStyle, type ResolvedFont } from '../helpers/fonts';
import { shortImageLabel } from '../helpers/short-image-label';
import { createText } from '../helpers/text';
import {
  resolveColorReference,
  resolveFillColor,
  resolveTextColor,
} from '../ai-homepage/color-refs';
import type { BrandTheme } from '../helpers/brand-theme';

async function createSocialText(options: {
  characters: string;
  font: ResolvedFont;
  size: number;
  color: RgbColor;
  name?: string;
}): Promise<TextNode> {
  await figma.loadFontAsync({ family: options.font.family, style: options.font.style });
  return createText(options);
}

export type BuiltSocialPost = {
  frame: FrameNode;
  frameName: string;
};

const SOCIAL_MARGIN = 40;

/**
 * Builds one publish-ready organic social feed post.
 * Photo-led and overlay-friendly — not a website hero or poster.
 */
export async function buildSocialPostFrame(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
): Promise<BuiltSocialPost> {
  const theme = await resolveSocialBrandTheme(analysis);
  const layoutVariant = normalizeSocialPostLayoutVariant(plan.layoutVariant);
  const { width, height } = resolveCanvasSize(plan);
  const frameName =
    plan.conceptName.trim() ||
    (theme.brandName ? `${theme.brandName} – Social Media` : 'Social Media');

  const frame = await buildFeedPost(plan, analysis, theme, layoutVariant, width, height);
  frame.name = frameName;
  return { frame, frameName };
}

/**
 * Builds every post in a social media pack.
 */
export async function buildSocialMediaPackFrames(
  pack: SocialMediaPack,
  analysis: BrandAnalysisResult,
): Promise<{ frames: FrameNode[]; frameName: string }> {
  const theme = await resolveSocialBrandTheme(analysis);
  const frames: FrameNode[] = [];

  for (const post of pack.posts) {
    const built = await buildSocialPostFrame(post, analysis);
    frames.push(built.frame);
  }

  const frameName =
    pack.conceptName.trim() ||
    (theme.brandName ? `${theme.brandName} – Social Media Pack` : 'Social Media Pack');

  return { frames, frameName };
}

async function buildFeedPost(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  layoutVariant: SocialPostLayoutVariant,
  width: number,
  height: number,
): Promise<FrameNode> {
  switch (layoutVariant) {
    case 'split-vertical':
      return buildSplitVertical(plan, analysis, theme, width, height);
    case 'typography-center':
      return buildTypographyCenter(plan, analysis, theme, width, height);
    case 'collage':
      return buildCollage(plan, analysis, theme, width, height);
    case 'product-focus':
      return buildProductFocus(plan, analysis, theme, width, height);
    case 'quote-focus':
      return buildQuoteFocus(plan, analysis, theme, width, height);
    case 'text-overlay':
    case 'photo-dominant':
    default:
      return buildPhotoOverlay(plan, analysis, theme, width, height, layoutVariant);
  }
}

/** Full-bleed photo field + bottom overlay copy band (photo-dominant / text-overlay). */
async function buildPhotoOverlay(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
  layoutVariant: SocialPostLayoutVariant,
): Promise<FrameNode> {
  const photoBase =
    resolveColorReference(plan.backgroundColorReference, analysis)?.rgb ??
    brandPhotoBase(theme);
  const overlay = soften(photoBase, 0.22);
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    overlay,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'social');
  const headingSize = socialHeadingSize(width, height, plan.format);
  // photo-dominant: taller image; text-overlay: slightly more copy room
  const bandShare = layoutVariant === 'text-overlay' ? 0.32 : 0.26;
  const bandHeight = Math.round(height * bandShare);
  const photoHeight = Math.max(height - bandHeight, Math.round(height * 0.55));

  const root = createFeedRoot(overlay, width, height);
  root.layoutMode = 'VERTICAL';
  root.itemSpacing = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;
  root.primaryAxisAlignItems = 'MAX';

  const photo = await createImagePlaceholder({
    width,
    height: photoHeight,
    label,
    fill: soften(photoBase, 0.08),
    textCandidates: [textColor, STRUCTURAL.pageBackground],
  });
  photo.cornerRadius = 0;
  photo.layoutGrow = 1;
  appendAutoLayoutChild(root, photo);

  const band = createAutoLayoutFrame({
    name: 'Overlay copy',
    direction: 'VERTICAL',
    gap: 12,
    stretch: true,
    padding: {
      top: 24,
      right: SOCIAL_MARGIN,
      bottom: SOCIAL_MARGIN,
      left: SOCIAL_MARGIN,
    },
    fill: overlay,
  });
  appendAutoLayoutChild(root, band);
  band.appendChild(await buildBrandChip(theme, textColor));
  band.appendChild(await buildFeedCopy(plan, theme, textColor, accent, headingSize));
  if (plan.content.cta.trim()) {
    band.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  }
  return root;
}

/** Photo top ~55%, copy below. */
async function buildSplitVertical(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    brandSurfaceFallback(theme),
  );
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    background,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'social');
  const headingSize = socialHeadingSize(width, height, plan.format);
  const photoHeight = Math.round(height * 0.55);

  const root = createFeedRoot(background, width, height);
  root.itemSpacing = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;

  const photo = await createImagePlaceholder({
    width,
    height: photoHeight,
    label,
    fill: theme.primary ? soften(theme.primary.rgb, 0.72) : brandPhotoBase(theme),
    textCandidates: [textColor],
  });
  photo.cornerRadius = 0;
  root.appendChild(photo);

  const copy = createAutoLayoutFrame({
    name: 'Copy band',
    direction: 'VERTICAL',
    gap: 14,
    stretch: true,
    grow: 1,
    padding: {
      top: 28,
      right: SOCIAL_MARGIN,
      bottom: SOCIAL_MARGIN,
      left: SOCIAL_MARGIN,
    },
    fill: background,
  });
  appendAutoLayoutChild(root, copy);
  copy.appendChild(await buildBrandChip(theme, textColor));
  copy.appendChild(await buildFeedCopy(plan, theme, textColor, accent, headingSize));
  if (plan.content.cta.trim()) {
    copy.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  }
  return root;
}

/** Type-led with optional small inset photo. */
async function buildTypographyCenter(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    theme.primary ? soften(theme.primary.rgb, 0.88) : brandSurfaceFallback(theme),
  );
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    background,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'social');
  const headingSize = Math.min(
    64,
    Math.max(40, socialHeadingSize(width, height, plan.format) + 4),
  );

  const root = createFeedRoot(background, width, height);
  root.primaryAxisAlignItems = 'SPACE_BETWEEN';
  root.paddingTop = SOCIAL_MARGIN;
  root.paddingBottom = SOCIAL_MARGIN;
  root.paddingLeft = SOCIAL_MARGIN;
  root.paddingRight = SOCIAL_MARGIN;

  root.appendChild(await buildBrandChip(theme, textColor));

  const middle = createAutoLayoutFrame({
    name: 'Midden',
    direction: 'VERTICAL',
    gap: 20,
    fill: null,
    stretch: true,
    grow: 1,
    primaryAlign: 'CENTER',
  });
  appendAutoLayoutChild(root, middle);
  middle.appendChild(await buildFeedCopy(plan, theme, textColor, accent, headingSize));

  const insetWidth = Math.max(width - SOCIAL_MARGIN * 2, 120);
  const insetHeight = Math.round(Math.min(height * 0.28, insetWidth * 0.62));
  const photo = await createImagePlaceholder({
    width: insetWidth,
    height: insetHeight,
    label,
    fill: soften(background, 0.14),
    textCandidates: [textColor],
  });
  photo.cornerRadius = 8;
  middle.appendChild(photo);

  if (plan.content.cta.trim()) {
    root.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  }
  return root;
}

/** 2×2 photo grid + short copy strip. */
async function buildCollage(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    brandSurfaceFallback(theme),
  );
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    background,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'social');
  const headingSize = Math.min(48, socialHeadingSize(width, height, plan.format));
  const stripHeight = Math.round(Math.min(height * 0.28, 320));
  const gridHeight = Math.max(height - stripHeight, Math.round(height * 0.65));
  const gap = 8;
  const cellW = Math.floor((width - gap) / 2);
  const cellH = Math.floor((gridHeight - gap) / 2);
  const photoFill = theme.primary
    ? soften(theme.primary.rgb, 0.7)
    : brandPhotoBase(theme);

  const root = createFeedRoot(background, width, height);
  root.itemSpacing = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;

  const grid = createAutoLayoutFrame({
    name: 'Collage grid',
    direction: 'VERTICAL',
    gap,
    fill: null,
    stretch: true,
    padding: 0,
  });
  appendAutoLayoutChild(root, grid);

  for (const rowIndex of [0, 1]) {
    const row = createAutoLayoutFrame({
      name: `Rij ${rowIndex + 1}`,
      direction: 'HORIZONTAL',
      gap,
      fill: null,
      stretch: true,
    });
    appendAutoLayoutChild(grid, row);
    for (const colIndex of [0, 1]) {
      const cell = await createImagePlaceholder({
        width: cellW,
        height: cellH,
        label: `${label} ${rowIndex * 2 + colIndex + 1}`,
        fill: soften(photoFill, 0.04 * (rowIndex * 2 + colIndex)),
        textCandidates: [textColor],
      });
      cell.cornerRadius = 0;
      row.appendChild(cell);
    }
  }

  const strip = createAutoLayoutFrame({
    name: 'Copy strip',
    direction: 'VERTICAL',
    gap: 10,
    stretch: true,
    grow: 1,
    padding: {
      top: 20,
      right: SOCIAL_MARGIN,
      bottom: SOCIAL_MARGIN,
      left: SOCIAL_MARGIN,
    },
    fill: background,
  });
  appendAutoLayoutChild(root, strip);
  strip.appendChild(await buildBrandChip(theme, textColor));
  strip.appendChild(
    await buildFeedCopy(plan, theme, textColor, accent, headingSize, 60),
  );
  if (plan.content.cta.trim()) {
    strip.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  }
  return root;
}

/** Centered product placeholder with brand + headline + subtle CTA. */
async function buildProductFocus(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    brandSurfaceFallback(theme),
  );
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    background,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const label = shortImageLabel(plan.imageBrief, 'social');
  const headingSize = socialHeadingSize(width, height, plan.format);
  const productSize = Math.round(Math.min(width, height) * 0.42);

  const root = createFeedRoot(background, width, height);
  root.primaryAxisAlignItems = 'CENTER';
  root.counterAxisAlignItems = 'CENTER';
  root.itemSpacing = 22;
  root.paddingTop = SOCIAL_MARGIN;
  root.paddingBottom = SOCIAL_MARGIN;
  root.paddingLeft = SOCIAL_MARGIN;
  root.paddingRight = SOCIAL_MARGIN;

  root.appendChild(await buildBrandChip(theme, textColor, true));

  const product = await createImagePlaceholder({
    width: productSize,
    height: productSize,
    label,
    fill: theme.primary ? soften(theme.primary.rgb, 0.75) : brandPhotoBase(theme),
    textCandidates: [textColor],
  });
  product.cornerRadius = 12;
  root.appendChild(product);

  const copy = await buildFeedCopy(plan, theme, textColor, accent, headingSize, 70, true);
  root.appendChild(copy);

  if (plan.content.cta.trim()) {
    root.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  }
  return root;
}

/** Large quote typography, minimal chrome. */
async function buildQuoteFocus(
  plan: SocialPostPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  width: number,
  height: number,
): Promise<FrameNode> {
  const background = resolveFillColor(
    plan.backgroundColorReference,
    analysis,
    theme.primary ? soften(theme.primary.rgb, 0.9) : brandSurfaceFallback(theme),
  );
  const textColor = resolveSocialTextColor(
    plan.textColorReference,
    analysis,
    background,
    theme,
  );
  const accent = resolveColorReference(plan.accentColorReference, analysis);
  const quoteSize = Math.min(
    64,
    Math.max(36, socialHeadingSize(width, height, plan.format) + 8),
  );

  const root = createFeedRoot(background, width, height);
  root.primaryAxisAlignItems = 'SPACE_BETWEEN';
  root.counterAxisAlignItems = 'CENTER';
  root.paddingTop = SOCIAL_MARGIN + 8;
  root.paddingBottom = SOCIAL_MARGIN + 8;
  root.paddingLeft = SOCIAL_MARGIN + 8;
  root.paddingRight = SOCIAL_MARGIN + 8;

  root.appendChild(await buildBrandChip(theme, textColor, true));

  const quoteBlock = createAutoLayoutFrame({
    name: 'Quote',
    direction: 'VERTICAL',
    gap: 16,
    fill: null,
    stretch: true,
    grow: 1,
    primaryAlign: 'CENTER',
    counterAlign: 'CENTER',
  });
  appendAutoLayoutChild(root, quoteBlock);

  const quoteText =
    plan.content.heading.trim() ||
    plan.content.body.trim() ||
    plan.content.eyebrow.trim();
  if (quoteText) {
    const node = await createSocialText({
      characters: `“${quoteText}”`,
      font: theme.titleFont,
      size: quoteSize,
      color: textColor,
      name: 'Quote',
    });
    node.textAlignHorizontal = 'CENTER';
    node.layoutAlign = 'STRETCH';
    node.textAutoResize = 'HEIGHT';
    node.lineHeight = { unit: 'PERCENT', value: 108 };
    quoteBlock.appendChild(node);
    node.layoutSizingHorizontal = 'FILL';
  }

  if (plan.content.body.trim() && plan.content.heading.trim()) {
    const attribution = await createSocialText({
      characters: plan.content.body.trim().slice(0, 80),
      font: theme.bodyFont,
      size: 16,
      color: accent?.rgb ?? textColor,
      name: 'Attribution',
    });
    attribution.textAlignHorizontal = 'CENTER';
    quoteBlock.appendChild(attribution);
  }

  if (plan.content.cta.trim()) {
    root.appendChild(
      await buildSubtleCta(plan.content.cta.trim(), theme, accent, textColor),
    );
  } else {
    const spacer = createAutoLayoutFrame({
      name: 'Spacer',
      direction: 'HORIZONTAL',
      fill: null,
      height: 8,
    });
    root.appendChild(spacer);
  }

  return root;
}

async function buildBrandChip(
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
    stretch: centered,
  });
  row.appendChild(
    await createSocialText({
      characters: theme.brandName.trim() || 'Logo',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 14,
      color: textColor,
      name: 'Merknaam',
    }),
  );
  return row;
}

async function buildFeedCopy(
  plan: SocialPostPlan,
  theme: BrandTheme,
  textColor: RgbColor,
  accent: UsableBrandColor | null,
  headingSize: number,
  bodyMax = 80,
  centered = false,
): Promise<FrameNode> {
  const stack = createAutoLayoutFrame({
    name: 'Copy',
    direction: 'VERTICAL',
    gap: 10,
    fill: null,
    stretch: true,
    counterAlign: centered ? 'CENTER' : 'MIN',
  });

  const { eyebrow, heading, body } = plan.content;

  if (eyebrow.trim()) {
    const node = await createSocialText({
      characters: eyebrow.trim().toUpperCase(),
      font: await ensureFontStyle(theme.bodyFont, 'Medium'),
      size: 11,
      color: accent?.rgb ?? textColor,
      name: 'Eyebrow',
    });
    node.letterSpacing = { unit: 'PIXELS', value: 1.6 };
    if (centered) node.textAlignHorizontal = 'CENTER';
    stack.appendChild(node);
  }

  if (heading.trim()) {
    const node = await createSocialText({
      characters: heading.trim(),
      font: theme.titleFont,
      size: headingSize,
      color: textColor,
      name: 'Headline',
    });
    if (centered) node.textAlignHorizontal = 'CENTER';
    node.layoutAlign = 'STRETCH';
    node.textAutoResize = 'HEIGHT';
    node.lineHeight = { unit: 'PERCENT', value: 104 };
    stack.appendChild(node);
    node.layoutSizingHorizontal = 'FILL';
  }

  if (body.trim()) {
    const short =
      body.trim().length > bodyMax
        ? `${body.trim().slice(0, bodyMax - 3)}…`
        : body.trim();
    const node = await createSocialText({
      characters: short,
      font: theme.bodyFont,
      size: 17,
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

async function buildSubtleCta(
  label: string,
  theme: BrandTheme,
  accent: UsableBrandColor | null,
  textColor: RgbColor,
): Promise<FrameNode> {
  return createButton({
    label,
    font: theme.titleFont,
    fill: accent ?? theme.primary,
    name: 'CTA',
    textCandidates: [textColor],
  });
}

function createFeedRoot(
  background: RgbColor,
  width: number,
  height: number,
): FrameNode {
  return createAutoLayoutFrame({
    name: 'Social Media',
    direction: 'VERTICAL',
    width,
    height,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    gap: 0,
    padding: 0,
    fill: background,
  });
}

function resolveCanvasSize(plan: SocialPostPlan): { width: number; height: number } {
  const fallback = resolveSocialFormatSize(plan.format);
  const width = Number.isFinite(plan.width) && plan.width > 0 ? plan.width : fallback.width;
  const height =
    Number.isFinite(plan.height) && plan.height > 0 ? plan.height : fallback.height;
  return { width, height };
}

/** Social heading scale 36–64 — never web-hero sizes. */
function socialHeadingSize(
  width: number,
  height: number,
  format: SocialPostFormat,
): number {
  if (
    format === 'instagram-story' ||
    format === 'instagram-reel' ||
    height >= 1700
  ) {
    return 64;
  }
  if (format === 'quote-card') return 48;
  if (height >= 1300) return 52;
  if (Math.min(width, height) <= 1080 && height <= 1100) return 40;
  if (height >= 1350) return 48;
  return 44;
}

function soften(color: RgbColor, amount: number): RgbColor {
  return {
    r: color.r + (1 - color.r) * amount,
    g: color.g + (1 - color.g) * amount,
    b: color.b + (1 - color.b) * amount,
  };
}

function brandColorCandidates(theme: BrandTheme): RgbColor[] {
  return theme.usableColors.map((color) => color.rgb);
}

function brandSurfaceFallback(theme: BrandTheme): RgbColor {
  const light = theme.usableColors.find((color) => isLightColor(color.rgb));
  if (light) {
    return light.rgb;
  }
  if (theme.primary) {
    return soften(theme.primary.rgb, 0.9);
  }
  return STRUCTURAL.pageBackground;
}

function brandPhotoBase(theme: BrandTheme): RgbColor {
  return (
    theme.primary?.rgb ??
    theme.accent?.rgb ??
    theme.usableColors[0]?.rgb ??
    STRUCTURAL.surface
  );
}

function resolveSocialTextColor(
  reference: string,
  analysis: BrandAnalysisResult,
  background: RgbColor,
  theme: BrandTheme,
): RgbColor {
  return resolveTextColor(reference, analysis, background, brandColorCandidates(theme));
}

function isLightColor(color: RgbColor): boolean {
  const luminance = 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b;
  return luminance > 0.72;
}
