import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import type {
  BusinessCardPlan,
  BusinessCardSidePlan,
} from '../../../../shared/business-card';
import {
  BUSINESS_CARD_HEIGHT,
  BUSINESS_CARD_WIDTH,
  normalizeBusinessCardLayoutVariant,
} from '../../../../shared/business-card';
import {
  appendAutoLayoutChild,
  createAutoLayoutFrame,
} from '../helpers/auto-layout';
import { resolveBrandTheme, type BrandTheme } from '../helpers/brand-theme';
import { STRUCTURAL, type RgbColor } from '../helpers/colors';
import { ensureFontStyle } from '../helpers/fonts';
import { createText } from '../helpers/text';
import {
  resolveColorReference,
  resolveFillColor,
  resolveTextColor,
} from '../ai-homepage/color-refs';
import { placeFramesHorizontally } from '../helpers/place-frames-on-page';

export type BuiltBusinessCard = {
  frontFrame: FrameNode;
  backFrame: FrameNode;
  frameName: string;
};

/** Slightly more internal air than before — card itself is smaller on canvas. */
const PAD = 48;

export async function buildBusinessCardFrames(
  plan: BusinessCardPlan,
  analysis: BrandAnalysisResult,
): Promise<BuiltBusinessCard> {
  const theme = await resolveBrandTheme(analysis);
  const frameName =
    plan.conceptName.trim() ||
    (theme.brandName ? `${theme.brandName} – Business Card` : 'Business Card');

  const front = await buildFront(plan.front, analysis, theme, `${frameName} – Voorkant`);
  const back = await buildBack(plan.back, analysis, theme, `${frameName} – Achterkant`);

  return { frontFrame: front, backFrame: back, frameName };
}

async function buildFront(
  side: BusinessCardSidePlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  name: string,
): Promise<FrameNode> {
  const layout = normalizeBusinessCardLayoutVariant(side.layoutVariant);
  const background = resolveFillColor(
    side.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(side.textColorReference, analysis, background);
  const accent =
    resolveColorReference(side.accentColorReference, analysis)?.rgb ??
    theme.accent?.rgb ??
    theme.primary?.rgb ??
    STRUCTURAL.border;

  if (layout === 'split-brand') {
    return buildFrontSplit(side, theme, name, background, textColor, accent, analysis);
  }
  if (layout === 'centered-minimal') {
    return buildFrontCentered(side, theme, name, background, textColor, accent);
  }
  return buildFrontClassic(side, theme, name, background, textColor, accent);
}

async function buildFrontClassic(
  side: BusinessCardSidePlan,
  theme: BrandTheme,
  name: string,
  background: RgbColor,
  textColor: RgbColor,
  accent: RgbColor,
): Promise<FrameNode> {
  const root = createCardRoot(name, background);
  root.layoutMode = 'HORIZONTAL';
  root.itemSpacing = 24;
  root.paddingTop = PAD;
  root.paddingBottom = PAD;
  root.paddingLeft = PAD;
  root.paddingRight = PAD;

  const bar = createAutoLayoutFrame({
    name: 'Accent',
    direction: 'VERTICAL',
    width: 5,
    height: BUSINESS_CARD_HEIGHT - PAD * 2,
    fill: accent,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
  });
  appendAutoLayoutChild(root, bar);

  const col = createAutoLayoutFrame({
    name: 'Inhoud',
    direction: 'VERTICAL',
    gap: 22,
    fill: null,
    stretch: true,
    grow: 1,
    primaryAlign: 'SPACE_BETWEEN',
  });
  appendAutoLayoutChild(root, col);

  col.appendChild(await buildLogoBlock(theme, textColor, accent, false));
  col.appendChild(await buildIdentityBlock(side, theme, textColor, accent));
  col.appendChild(await buildContactGrid(side, theme, textColor));
  return root;
}

async function buildFrontCentered(
  side: BusinessCardSidePlan,
  theme: BrandTheme,
  name: string,
  background: RgbColor,
  textColor: RgbColor,
  accent: RgbColor,
): Promise<FrameNode> {
  const root = createCardRoot(name, background);
  root.primaryAxisAlignItems = 'CENTER';
  root.counterAxisAlignItems = 'CENTER';
  root.itemSpacing = 20;
  root.paddingTop = PAD;
  root.paddingBottom = PAD;
  root.paddingLeft = 56;
  root.paddingRight = 56;

  root.appendChild(await buildLogoBlock(theme, textColor, accent, true));
  root.appendChild(await buildIdentityBlock(side, theme, textColor, accent, true));
  root.appendChild(await buildContactGrid(side, theme, textColor, true));
  return root;
}

async function buildFrontSplit(
  side: BusinessCardSidePlan,
  theme: BrandTheme,
  name: string,
  background: RgbColor,
  textColor: RgbColor,
  accent: RgbColor,
  analysis: BrandAnalysisResult,
): Promise<FrameNode> {
  const root = createCardRoot(name, background);
  root.layoutMode = 'HORIZONTAL';
  root.itemSpacing = 0;
  root.paddingTop = 0;
  root.paddingBottom = 0;
  root.paddingLeft = 0;
  root.paddingRight = 0;

  const brandPanel = createAutoLayoutFrame({
    name: 'Merkpaneel',
    direction: 'VERTICAL',
    width: Math.round(BUSINESS_CARD_WIDTH * 0.34),
    height: BUSINESS_CARD_HEIGHT,
    fill: accent,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    primaryAlign: 'CENTER',
    counterAlign: 'CENTER',
    padding: 32,
    gap: 14,
  });
  appendAutoLayoutChild(root, brandPanel);
  const panelText = resolveTextColor('', analysis, accent);
  brandPanel.appendChild(
    await createText({
      characters: theme.brandName.trim() || 'Logo',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 34,
      color: panelText,
      name: 'Logo',
    }),
  );
  const monogram = monogramFrom(theme.brandName);
  if (monogram) {
    brandPanel.appendChild(
      await createText({
        characters: monogram,
        font: await ensureFontStyle(theme.titleFont, 'Bold'),
        size: 64,
        color: panelText,
        name: 'Monogram',
      }),
    );
  }

  const right = createAutoLayoutFrame({
    name: 'Inhoud',
    direction: 'VERTICAL',
    gap: 22,
    fill: null,
    stretch: true,
    grow: 1,
    padding: { top: PAD, bottom: PAD, left: 32, right: PAD },
    primaryAlign: 'SPACE_BETWEEN',
  });
  appendAutoLayoutChild(root, right);
  right.appendChild(await buildIdentityBlock(side, theme, textColor, accent));
  right.appendChild(await buildContactGrid(side, theme, textColor));
  return root;
}

async function buildBack(
  side: BusinessCardSidePlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  name: string,
): Promise<FrameNode> {
  const layout = normalizeBusinessCardLayoutVariant(side.layoutVariant);
  const accent =
    resolveColorReference(side.accentColorReference, analysis)?.rgb ??
    theme.primary?.rgb ??
    STRUCTURAL.text;
  const background = resolveFillColor(
    side.backgroundColorReference,
    analysis,
    accent,
  );
  const textColor = resolveTextColor(side.textColorReference, analysis, background);
  const quote =
    side.contact.tagline.trim() ||
    side.footerNote.trim() ||
    theme.toneNotes[0]?.trim() ||
    theme.summary.trim().slice(0, 48) ||
    'Merkidentiteit';

  const root = createCardRoot(name, background);
  root.primaryAxisAlignItems = 'CENTER';
  root.counterAxisAlignItems = 'CENTER';
  root.itemSpacing = 22;
  root.paddingTop = PAD;
  root.paddingBottom = PAD;
  root.paddingLeft = PAD;
  root.paddingRight = PAD;

  if (layout === 'split-brand') {
    root.layoutMode = 'HORIZONTAL';
    root.primaryAxisAlignItems = 'CENTER';
    root.counterAxisAlignItems = 'CENTER';
    root.itemSpacing = 0;
    root.paddingTop = 0;
    root.paddingBottom = 0;
    root.paddingLeft = 0;
    root.paddingRight = 0;

    const left = createAutoLayoutFrame({
      name: 'Accentvlak',
      direction: 'VERTICAL',
      width: Math.round(BUSINESS_CARD_WIDTH * 0.38),
      height: BUSINESS_CARD_HEIGHT,
      fill: soften(background, 0.12),
      primaryAxis: 'FIXED',
      counterAxis: 'FIXED',
      primaryAlign: 'CENTER',
      counterAlign: 'CENTER',
      padding: 24,
    });
    appendAutoLayoutChild(root, left);
    left.appendChild(
      await createText({
        characters: monogramFrom(theme.brandName) || '•',
        font: await ensureFontStyle(theme.titleFont, 'Bold'),
        size: 96,
        color: textColor,
        name: 'Monogram',
      }),
    );

    const right = createAutoLayoutFrame({
      name: 'Merk',
      direction: 'VERTICAL',
      gap: 16,
      fill: null,
      stretch: true,
      grow: 1,
      primaryAlign: 'CENTER',
      counterAlign: 'CENTER',
      padding: 40,
    });
    appendAutoLayoutChild(root, right);
    right.appendChild(
      await createText({
        characters: theme.brandName.trim() || 'Merk',
        font: await ensureFontStyle(theme.titleFont, 'Bold'),
        size: 36,
        color: textColor,
        name: 'Merknaam',
      }),
    );
    right.appendChild(
      await createText({
        characters: quote,
        font: await ensureFontStyle(theme.bodyFont, 'Regular'),
        size: 16,
        color: textColor,
        name: 'Merkquote',
      }),
    );
    return root;
  }

  const logoSize = layout === 'centered-minimal' ? 30 : 38;
  root.appendChild(
    await createText({
      characters: theme.brandName.trim() || 'Logo',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: logoSize,
      color: textColor,
      name: 'Merknaam',
    }),
  );

  const mono = monogramFrom(theme.brandName);
  if (mono) {
    const badge = createAutoLayoutFrame({
      name: 'Monogram badge',
      direction: 'VERTICAL',
      width: 120,
      height: 120,
      fill: soften(textColor, 0.88),
      primaryAxis: 'FIXED',
      counterAxis: 'FIXED',
      primaryAlign: 'CENTER',
      counterAlign: 'CENTER',
      cornerRadius: 60,
    });
    badge.fills = [{ type: 'SOLID', color: soften(background, -0.15) }];
    badge.appendChild(
      await createText({
        characters: mono,
        font: await ensureFontStyle(theme.titleFont, 'Bold'),
        size: 40,
        color: textColor,
        name: 'Monogram',
      }),
    );
    root.appendChild(badge);
  }

  const rule = createAutoLayoutFrame({
    name: 'Accentlijn',
    direction: 'HORIZONTAL',
    width: 72,
    height: 3,
    fill: textColor,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
  });
  root.appendChild(rule);

  const quoteNode = await createText({
    characters: quote,
    font: await ensureFontStyle(theme.bodyFont, 'Regular'),
    size: 18,
    color: textColor,
    name: 'Merkquote',
  });
  quoteNode.textAlignHorizontal = 'CENTER';
  root.appendChild(quoteNode);

  return root;
}

async function buildLogoBlock(
  theme: BrandTheme,
  textColor: RgbColor,
  accent: RgbColor,
  centered: boolean,
): Promise<FrameNode> {
  const block = createAutoLayoutFrame({
    name: 'Logo',
    direction: 'VERTICAL',
    gap: 8,
    fill: null,
    stretch: true,
    counterAlign: centered ? 'CENTER' : 'MIN',
  });
  block.appendChild(
    await createText({
      characters: theme.brandName.trim() || 'Logo',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 26,
      color: textColor,
      name: 'Merknaam',
    }),
  );
  const rule = createAutoLayoutFrame({
    name: 'Accentlijn',
    direction: 'HORIZONTAL',
    width: 48,
    height: 3,
    fill: accent,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
  });
  block.appendChild(rule);
  return block;
}

async function buildIdentityBlock(
  side: BusinessCardSidePlan,
  theme: BrandTheme,
  textColor: RgbColor,
  accent: RgbColor,
  centered = false,
): Promise<FrameNode> {
  const block = createAutoLayoutFrame({
    name: 'Identiteit',
    direction: 'VERTICAL',
    gap: 6,
    fill: null,
    stretch: true,
    counterAlign: centered ? 'CENTER' : 'MIN',
  });

  const displayName = side.contact.name.trim() || placeholder('Naam');
  const nameNode = await createText({
    characters: displayName,
    font: await ensureFontStyle(theme.titleFont, 'Bold'),
    size: 32,
    color: side.contact.name.trim() ? textColor : soften(textColor, 0.35),
    name: 'Naam',
  });
  if (centered) nameNode.textAlignHorizontal = 'CENTER';
  block.appendChild(nameNode);

  const title = side.contact.title.trim() || placeholder('Functie');
  const titleNode = await createText({
    characters: title,
    font: await ensureFontStyle(theme.bodyFont, 'Regular'),
    size: 18,
    color: side.contact.title.trim() ? accent : soften(textColor, 0.35),
    name: 'Functie',
  });
  if (centered) titleNode.textAlignHorizontal = 'CENTER';
  block.appendChild(titleNode);

  const company =
    side.contact.company.trim() || theme.brandName.trim() || placeholder('Bedrijf');
  const companyNode = await createText({
    characters: company,
    font: await ensureFontStyle(theme.bodyFont, 'Medium'),
    size: 17,
    color: textColor,
    name: 'Bedrijf',
  });
  if (centered) companyNode.textAlignHorizontal = 'CENTER';
  block.appendChild(companyNode);

  return block;
}

async function buildContactGrid(
  side: BusinessCardSidePlan,
  theme: BrandTheme,
  textColor: RgbColor,
  centered = false,
): Promise<FrameNode> {
  const grid = createAutoLayoutFrame({
    name: 'Contact',
    direction: 'VERTICAL',
    gap: 8,
    fill: null,
    stretch: true,
    counterAlign: centered ? 'CENTER' : 'MIN',
  });

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Telefoon', value: side.contact.phone },
    { label: 'E-mail', value: side.contact.email },
    { label: 'Website', value: side.contact.website },
    { label: 'Adres', value: side.contact.address },
  ];

  for (const row of rows) {
    const value = row.value.trim();
    const text = value || placeholder(row.label);
    const node = await createText({
      characters: text,
      font: await ensureFontStyle(theme.bodyFont, value ? 'Medium' : 'Regular'),
      size: 16,
      color: value ? textColor : soften(textColor, 0.35),
      name: row.label,
    });
    if (centered) node.textAlignHorizontal = 'CENTER';
    grid.appendChild(node);
  }

  const qr = createAutoLayoutFrame({
    name: 'QR-placeholder',
    direction: 'VERTICAL',
    width: 84,
    height: 84,
    fill: soften(textColor, 0.82),
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    primaryAlign: 'CENTER',
    counterAlign: 'CENTER',
    cornerRadius: 4,
  });
  qr.appendChild(
    await createText({
      characters: 'QR',
      font: await ensureFontStyle(theme.bodyFont, 'Medium'),
      size: 14,
      color: textColor,
      name: 'QR label',
    }),
  );
  if (!centered) {
    grid.appendChild(qr);
  } else {
    const qrRow = createAutoLayoutFrame({
      name: 'QR rij',
      direction: 'HORIZONTAL',
      fill: null,
      primaryAlign: 'CENTER',
      stretch: true,
    });
    qrRow.appendChild(qr);
    grid.appendChild(qrRow);
  }

  return grid;
}

function placeholder(label: string): string {
  return `[${label}]`;
}

function monogramFrom(brandName: string): string {
  const parts = brandName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function createCardRoot(name: string, background: RgbColor): FrameNode {
  return createAutoLayoutFrame({
    name,
    direction: 'VERTICAL',
    width: BUSINESS_CARD_WIDTH,
    height: BUSINESS_CARD_HEIGHT,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    gap: 16,
    fill: background,
    cornerRadius: 6,
  });
}

export async function buildAndPlaceBusinessCard(
  plan: BusinessCardPlan,
  analysis: BrandAnalysisResult,
): Promise<BuiltBusinessCard> {
  const built = await buildBusinessCardFrames(plan, analysis);
  placeFramesHorizontally([built.frontFrame, built.backFrame], 32);
  return built;
}

function soften(color: RgbColor, amount: number): RgbColor {
  if (amount >= 0) {
    return {
      r: color.r + (1 - color.r) * amount,
      g: color.g + (1 - color.g) * amount,
      b: color.b + (1 - color.b) * amount,
    };
  }
  const t = Math.abs(amount);
  return {
    r: color.r * (1 - t),
    g: color.g * (1 - t),
    b: color.b * (1 - t),
  };
}
