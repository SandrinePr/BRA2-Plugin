import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import {
  createAutoLayoutFrame,
  ensureFillWidth,
} from './auto-layout';
import { createButton } from './button';
import {
  STRUCTURAL,
  contrastRatio,
  getReadableTextColor,
  getUsableBrandColors,
  hexToRgb,
  type RgbColor,
  type UsableBrandColor,
} from './colors';
import {
  ensureFontStyle,
  loadStructuralFonts,
  resolveFont,
  type ResolvedFont,
} from './fonts';
import {
  applyTextFillWidth,
  createInterText,
  createText,
  makeTextFillWidth,
} from './text';
import {
  normalizeGeneratedText,
  normalizeGeneratedValue,
} from './text-normalize';

const FRAME_WIDTH = 1440;
/** Horizontal page padding — multiple of 8. */
const PAD_X = 72;
const CONTENT_WIDTH = FRAME_WIDTH - PAD_X * 2;
/** 8px grid helpers. */
const G = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 40,
  xxl: 48,
  sectionY: 64,
} as const;

export type BuiltTestDesign = {
  frame: FrameNode;
  frameName: string;
};

type ShowcaseTheme = {
  brandName: string;
  analysis: BrandAnalysisResult;
  colors: UsableBrandColor[];
  primary: UsableBrandColor | null;
  secondary: UsableBrandColor | null;
  accent: UsableBrandColor | null;
  background: UsableBrandColor | null;
  titleFont: ResolvedFont;
  bodyFont: ResolvedFont;
  domain: BrandDomain;
  /** Brand palette used for readable text selection. */
  textCandidates: RgbColor[];
};

type BrandDomain = 'hospitality' | 'general';

type ColorRole = {
  role: string;
  color: UsableBrandColor;
};

function inkOn(
  theme: ShowcaseTheme,
  background: RgbColor,
  options?: { preferred?: RgbColor | null; largeText?: boolean },
): RgbColor {
  return getReadableTextColor(background, {
    preferred: options?.preferred ?? null,
    candidates: theme.textCandidates,
    largeText: options?.largeText,
  });
}

/**
 * Pick a brand fill that can host AA text. If the preferred fill cannot,
 * fall back to a dark or light brand surface that can.
 */
function readableBrandSurface(
  theme: ShowcaseTheme,
  preferred: RgbColor,
  options?: { largeText?: boolean },
): { fill: RgbColor; ink: RgbColor } {
  const min = options?.largeText ? 3 : 4.5;
  const tryFill = (fill: RgbColor) => {
    const ink = inkOn(theme, fill, { largeText: options?.largeText });
    return { fill, ink, ratio: contrastRatio(fill, ink) };
  };

  const preferredPair = tryFill(preferred);
  if (preferredPair.ratio >= min) {
    return { fill: preferredPair.fill, ink: preferredPair.ink };
  }

  const dark = tryFill(emphasisFill(theme));
  if (dark.ratio >= min) {
    return { fill: dark.fill, ink: dark.ink };
  }

  const light = tryFill(surfaceFill(theme));
  return { fill: light.fill, ink: light.ink };
}

function surfaceFill(theme: ShowcaseTheme): RgbColor {
  // Prefer a light brand surface for cards/page; never use a dark "background" role as card fill.
  if (theme.background && relativeIsLight(theme.background.rgb)) {
    return theme.background.rgb;
  }
  const preferredHex = new Set(['#F7F5F2', '#F2EEE8', '#FFFFFF']);
  const named = theme.colors.find((color) =>
    preferredHex.has(color.hex.toUpperCase()),
  );
  if (named) return named.rgb;
  const light = theme.colors.find((color) => relativeIsLight(color.rgb));
  return light?.rgb ?? hexToRgb('#F7F5F2');
}

/** Dark brand panel (reservation / emphasis) — never a light wash. */
function emphasisFill(theme: ShowcaseTheme): RgbColor {
  if (theme.background && !relativeIsLight(theme.background.rgb)) {
    return theme.background.rgb;
  }
  const darkOlive = theme.colors.find((color) =>
    /olive|olijf|524C3F/i.test(`${color.name} ${color.hex}`),
  );
  if (darkOlive) return darkOlive.rgb;
  if (theme.primary && !relativeIsLight(theme.primary.rgb)) {
    return theme.primary.rgb;
  }
  const anyDark = theme.colors.find((color) => isDark(color.rgb));
  return anyDark?.rgb ?? theme.primary?.rgb ?? hexToRgb('#000000');
}

function brandMutedPreferred(theme: ShowcaseTheme): RgbColor | null {
  const grey = theme.colors.find((color) =>
    /grey|gray|grijs|4C4C4C/i.test(`${color.name} ${color.hex}`),
  );
  return grey?.rgb ?? theme.secondary?.rgb ?? null;
}

function relativeIsLight(color: RgbColor): boolean {
  return 0.2126 * color.r + 0.7152 * color.g + 0.0722 * color.b > 0.72;
}

/**
 * Premium mini design-system / style guide showcase.
 * Not a brandbook summary — a Senior Brand Designer presentation board.
 */
export async function buildTestDesignFrame(
  analysisInput: BrandAnalysisResult,
): Promise<BuiltTestDesign> {
  await loadStructuralFonts();

  // Defensive: clean any mojibake in the analysis object before rendering.
  const analysis = normalizeGeneratedValue(analysisInput);

  const colors = getUsableBrandColors(analysis.colors);
  const roles = assignColorRoles(colors);
  const primary = roles.find((r) => r.role === 'Primary')?.color ?? colors[0] ?? null;
  const secondary =
    roles.find((r) => r.role === 'Secondary')?.color ?? colors[1] ?? null;
  const accent =
    roles.find((r) => r.role === 'Accent')?.color ?? colors[2] ?? colors[1] ?? null;
  const background =
    roles.find((r) => r.role === 'Background')?.color ?? null;

  const brandFont = await resolveBrandFont(analysis);
  let titleFont: ResolvedFont = brandFont ?? {
    family: 'Inter',
    style: 'Bold',
    usedFallback: false,
    requestedFamily: 'Inter',
  };
  if (!brandFont) {
    await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });
  } else {
    titleFont = await ensureFontStyle(brandFont, 'Bold');
  }
  const bodyFont: ResolvedFont = brandFont
    ? await ensureFontStyle(brandFont, 'Regular')
    : {
        family: 'Inter',
        style: 'Regular',
        usedFallback: false,
        requestedFamily: 'Inter',
      };

  const brandName = analysis.brandName.trim();
  // Text colors: exclusively brandbook swatches from the analysis.
  const textCandidates: RgbColor[] = colors.map((color) => color.rgb);
  if (textCandidates.length === 0) {
    textCandidates.push(hexToRgb('#000000'), hexToRgb('#F7F5F2'));
  }
  const theme: ShowcaseTheme = {
    brandName,
    analysis,
    colors,
    primary,
    secondary,
    accent,
    background,
    titleFont,
    bodyFont,
    domain: detectDomain(analysis),
    textCandidates,
  };

  const frameName = normalizeGeneratedText(
    brandName ? `${brandName} – Design system` : 'Design system showcase',
  );

  const pageFill = surfaceFill(theme);
  const root = frame({
    name: frameName,
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: 0,
    fill: pageFill,
  });

  const sections = [
    await buildHero(theme),
    await buildPaletteBoard(theme, roles),
    await buildTypeScale(theme),
    await buildComponents(theme),
    await buildImagery(theme),
    await buildRules(theme),
  ];

  for (const section of sections) {
    placeStretch(root, section);
  }

  return { frame: root, frameName };
}

async function resolveBrandFont(
  analysis: BrandAnalysisResult,
): Promise<ResolvedFont | null> {
  const first = analysis.typography.find((entry) => entry.fontFamily.trim());
  if (!first) return null;
  return resolveFont(first.fontFamily, first.weight);
}

function detectDomain(analysis: BrandAnalysisResult): BrandDomain {
  const blob = [
    analysis.brandName,
    analysis.summary,
    ...analysis.targetAudience,
    ...analysis.visualStyle,
    ...analysis.imageGuidelines,
  ]
    .join(' ')
    .toLowerCase();
  if (
    /restaurant|bistro|bistrot|café|cafe|hotel|bar|food|keuken|cuisine|dining|hospitality|menu|dish|wine|wijn/.test(
      blob,
    )
  ) {
    return 'hospitality';
  }
  return 'general';
}

function assignColorRoles(colors: UsableBrandColor[]): ColorRole[] {
  if (colors.length === 0) return [];

  const used = new Set<number>();
  const pick = (
    role: string,
    predicate: (c: UsableBrandColor) => boolean,
  ): ColorRole | null => {
    const index = colors.findIndex((c, i) => !used.has(i) && predicate(c));
    if (index < 0) return null;
    used.add(index);
    return { role, color: colors[index] };
  };

  const roles: ColorRole[] = [];
  const push = (item: ColorRole | null) => {
    if (item) roles.push(item);
  };

  // Logical brandbook order: Primary → Secondary → Accent → Background → Surface → Neutral → Supporting
  push(
    pick(
      'Primary',
      (c) =>
        /primary|hoofd|merk|brand|main|black|zwart/i.test(`${c.name} ${c.usage}`) ||
        (isDark(c.rgb) && !isSaturated(c.rgb)),
    ),
  );
  push(
    pick(
      'Secondary',
      (c) =>
        /secondary|secundair|dark.?grey|donker.?grijs|262625/i.test(
          `${c.name} ${c.usage} ${c.hex}`,
        ) || (isDark(c.rgb) && !isSaturated(c.rgb)),
    ),
  );
  push(
    pick(
      'Accent',
      (c) =>
        /accent|cta|highlight|gold|bruin|brown|matte|actie|956B3D/i.test(
          `${c.name} ${c.usage} ${c.hex}`,
        ) || isSaturated(c.rgb),
    ),
  );
  push(
    pick(
      'Background',
      (c) =>
        /background|achtergrond|olive|olijf|524C3F/i.test(
          `${c.name} ${c.usage} ${c.hex}`,
        ) && !isLight(c.rgb),
    ),
  );
  push(
    pick(
      'Surface',
      (c) =>
        /surface|beige|off.?white|cream|F7F5F2|F2EEE8/i.test(
          `${c.name} ${c.usage} ${c.hex}`,
        ) || isLight(c.rgb),
    ),
  );
  push(
    pick(
      'Neutral',
      (c) =>
        /neutral|grey|gray|grijs|4C4C4C|8D8B7E/i.test(
          `${c.name} ${c.usage} ${c.hex}`,
        ),
    ),
  );

  colors.forEach((color, index) => {
    if (used.has(index)) return;
    used.add(index);
    roles.push({ role: 'Supporting', color });
  });

  if (!roles.some((r) => r.role === 'Primary') && colors[0]) {
    roles.unshift({ role: 'Primary', color: colors[0] });
  }

  return roles;
}

function isDark(c: RgbColor): boolean {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.35;
}

function isLight(c: RgbColor): boolean {
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b > 0.78;
}

function isSaturated(c: RgbColor): boolean {
  const max = Math.max(c.r, c.g, c.b);
  const min = Math.min(c.r, c.g, c.b);
  return max - min > 0.25 && !isLight(c);
}

function enableWrap(frame: FrameNode, gap = 12): void {
  frame.layoutWrap = 'WRAP';
  frame.itemSpacing = gap;
  if ('counterAxisSpacing' in frame) {
    frame.counterAxisSpacing = gap;
  }
}

async function sectionLabel(
  title: string,
  color: RgbColor = STRUCTURAL.mutedText,
): Promise<TextNode> {
  return createInterText({
    characters: title.toUpperCase(),
    style: 'Medium',
    size: 11,
    color,
    name: 'Section label',
  });
}

/**
 * Testontwerp frame factory.
 * Never clips by default — page height hugs content (style guides may be 3000–5000px).
 * Only intentional fixed-size placeholders (imagery tiles) may clip.
 */
function frame(options: Parameters<typeof createAutoLayoutFrame>[0]): FrameNode {
  return createAutoLayoutFrame(options);
}

async function appendFillText(
  parent: FrameNode,
  text: TextNode,
): Promise<void> {
  // Text wraps to parent width. Parent must already be FIXED or FILL width —
  // never HUG — otherwise FILL text expands the parent (classic Figma bug).
  makeTextFillWidth(text);
  parent.appendChild(text);
  applyTextFillWidth(text);
}

/** Place a full-width child into a vertical auto-layout section. */
function placeStretch(parent: FrameNode, child: FrameNode): void {
  parent.appendChild(child);
  ensureFillWidth(child);
}

/**
 * Horizontal content row with a fixed page content width inside padded sections.
 * Avoids HUG rows that grow past the 1440 frame.
 */
function createContentRow(name: string, gap: number = G.md): FrameNode {
  return frame({
    name,
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
}

function hairline(theme: ShowcaseTheme, width?: number): FrameNode {
  const line = frame({
    name: 'Divider',
    direction: 'HORIZONTAL',
    width: width ?? CONTENT_WIDTH,
    height: 1,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: theme.accent?.rgb ?? brandMutedPreferred(theme) ?? STRUCTURAL.border,
  });
  return line;
}

function brandPayoff(theme: ShowcaseTheme): string {
  const tone = theme.analysis.toneOfVoice.filter(Boolean);
  if (tone.length >= 2) return tone.slice(0, 2).join(' · ');
  if (tone[0]) return tone[0];
  if (theme.domain === 'hospitality') return 'Verrassend vertrouwd';
  return theme.analysis.visualStyle[0] || 'Merk met karakter';
}

function brandIntro(theme: ShowcaseTheme): string {
  const raw = theme.analysis.summary.trim();
  if (raw) {
    if (raw.length <= 160) return raw;
    const cut = raw.slice(0, 157);
    const lastSpace = cut.lastIndexOf(' ');
    return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim()}…`;
  }
  if (theme.domain === 'hospitality') {
    return 'Franse elegantie, warme sfeer en ambachtelijke keuken — verfijnd, toegankelijk en gastvrij.';
  }
  return (
    theme.analysis.visualStyle.slice(0, 3).join(' · ') ||
    'Een heldere merkidentiteit met rust en precisie.'
  );
}

// ——— Hero (replaces thin header + empty DNA) ———

async function buildHero(theme: ShowcaseTheme): Promise<FrameNode> {
  const dark = emphasisFill(theme);
  const light = surfaceFill(theme);
  const accent = theme.accent?.rgb ?? theme.primary?.rgb ?? dark;
  const darkInk = inkOn(theme, dark, { largeText: true });
  const darkMuted = inkOn(theme, dark, { preferred: brandMutedPreferred(theme) });
  const lightInk = inkOn(theme, light, { largeText: true });

  const section = frame({
    name: 'Hero',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: 0,
    fill: dark,
  });

  // Slim utility bar — full section width, fixed content inside via padding
  const bar = frame({
    name: 'Hero bar',
    direction: 'HORIZONTAL',
    width: FRAME_WIDTH,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    primaryAlign: 'SPACE_BETWEEN',
    counterAlign: 'CENTER',
    padding: { top: G.sm, bottom: G.sm, left: PAD_X, right: PAD_X },
    gap: G.md,
    fill: dark,
  });
  bar.appendChild(
    await createInterText({
      characters: 'DESIGN SYSTEM',
      style: 'Medium',
      size: 11,
      color: darkMuted,
      name: 'Hero meta',
    }),
  );
  bar.appendChild(
    await createInterText({
      characters: theme.domain === 'hospitality' ? 'Hospitality · Brand' : 'Brand guidelines',
      style: 'Medium',
      size: 11,
      color: darkMuted,
      name: 'Hero domain',
    }),
  );
  placeStretch(section, bar);

  const rule = frame({
    name: 'Hero accent rule',
    direction: 'HORIZONTAL',
    width: FRAME_WIDTH,
    height: 3,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: accent,
  });
  placeStretch(section, rule);

  // Fixed-width content row (never HUG past page)
  const body = createContentRow('Hero body', G.lg);
  body.paddingTop = G.xxl;
  body.paddingBottom = G.xxl;
  body.counterAxisAlignItems = 'MIN';
  // Re-apply page padding by nesting inside a padded shell
  const bodyShell = frame({
    name: 'Hero body shell',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    padding: { top: 0, bottom: 0, left: PAD_X, right: PAD_X },
    fill: dark,
  });
  placeStretch(section, bodyShell);

  const leftW = Math.floor((CONTENT_WIDTH - G.lg) * 0.62);
  const rightW = CONTENT_WIDTH - G.lg - leftW;

  const left = frame({
    name: 'Hero intro',
    direction: 'VERTICAL',
    width: leftW,
    gap: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFillText(
    left,
    await createInterText({
      characters: theme.domain === 'hospitality' ? 'GASTRONOMIE · AMBACHT · SFEER' : 'IDENTITEIT · SYSTEEM · TOON',
      style: 'Medium',
      size: 12,
      color: inkOn(theme, dark, { preferred: theme.accent?.rgb ?? null }),
      name: 'Hero eyebrow',
    }),
  );
  const title = await createText({
    characters: theme.brandName || 'Merkidentiteit',
    font: theme.titleFont,
    size: 56,
    color: darkInk,
    name: 'Hero title',
  });
  title.lineHeight = { unit: 'PERCENT', value: 104 };
  await appendFillText(left, title);

  const payoff = await createText({
    characters: brandPayoff(theme),
    font: await ensureFontStyle(theme.titleFont, 'Medium').catch(() => theme.titleFont),
    size: 24,
    color: darkInk,
    name: 'Hero payoff',
  });
  payoff.lineHeight = { unit: 'PERCENT', value: 120 };
  await appendFillText(left, payoff);

  const intro = await createText({
    characters: brandIntro(theme),
    font: theme.bodyFont,
    size: 15,
    color: darkMuted,
    name: 'Hero intro copy',
  });
  intro.lineHeight = { unit: 'PERCENT', value: 140 };
  await appendFillText(left, intro);
  body.appendChild(left);

  const right = frame({
    name: 'Hero side panel',
    direction: 'VERTICAL',
    width: rightW,
    gap: G.sm,
    padding: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: light,
    cornerRadius: 4,
  });
  await appendFillText(
    right,
    await createInterText({
      characters: 'MERKNOTITIES',
      style: 'Medium',
      size: 11,
      color: inkOn(theme, light, { preferred: brandMutedPreferred(theme) }),
      name: 'Side label',
    }),
  );
  const sideTitle = await createText({
    characters: theme.domain === 'hospitality'
      ? 'Franse elegantie met warme gastvrijheid'
      : 'Heldere merkkeuzes, consequent toegepast',
    font: theme.titleFont,
    size: 18,
    color: lightInk,
    name: 'Side title',
  });
  await appendFillText(right, sideTitle);

  const tags = uniqueShort([
    ...theme.analysis.toneOfVoice,
    ...theme.analysis.visualStyle,
    ...(theme.analysis.shapes ?? []),
  ]).slice(0, 6);
  if (tags.length > 0) {
    const wrap = frame({
      name: 'Hero tags',
      direction: 'HORIZONTAL',
      width: rightW - G.md * 2,
      gap: G.xs,
      primaryAxis: 'FIXED',
      counterAxis: 'AUTO',
      fill: null,
    });
    enableWrap(wrap, G.xs);
    for (const tag of tags) {
      const chipFill = theme.accent?.rgb ?? emphasisFill(theme);
      const chip = frame({
        name: `Tag – ${tag}`,
        direction: 'HORIZONTAL',
        padding: { top: 6, bottom: 6, left: 10, right: 10 },
        fill: chipFill,
        cornerRadius: 2,
      });
      chip.appendChild(
        await createInterText({
          characters: tag.slice(0, 22),
          style: 'Medium',
          size: 11,
          color: inkOn(theme, chipFill),
          name: 'Tag label',
        }),
      );
      wrap.appendChild(chip);
    }
    right.appendChild(wrap);
  } else {
    const note = await createText({
      characters: theme.domain === 'hospitality'
        ? 'Seizoensgebonden, ambachtelijk, verfijnd toegankelijk.'
        : 'Consistent, rustig, herkenbaar.',
      font: theme.bodyFont,
      size: 14,
      color: inkOn(theme, light, { preferred: brandMutedPreferred(theme) }),
      name: 'Side note',
    });
    await appendFillText(right, note);
  }
  body.appendChild(right);
  bodyShell.appendChild(body);

  return section;
}

function uniqueShort(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const value = item.trim();
    if (!value || value.length > 28) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

// ——— Color board ———

async function buildPaletteBoard(
  theme: ShowcaseTheme,
  roles: ColorRole[],
): Promise<FrameNode> {
  const sectionFill = surfaceFill(theme);
  const headingInk = inkOn(theme, sectionFill, { largeText: true });
  const mutedInk = inkOn(theme, sectionFill, {
    preferred: brandMutedPreferred(theme),
  });
  const section = frame({
    name: 'Kleuren',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: G.md,
    padding: { top: G.sectionY, bottom: G.sectionY, left: PAD_X, right: PAD_X },
    fill: sectionFill,
  });

  const headRow = frame({
    name: 'Palette head',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.md,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    primaryAlign: 'SPACE_BETWEEN',
    counterAlign: 'MAX',
    fill: null,
  });
  const headLeft = frame({
    name: 'Palette titles',
    direction: 'VERTICAL',
    width: Math.floor(CONTENT_WIDTH * 0.62),
    gap: G.xs,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFillText(headLeft, await sectionLabel('KLEUREN', mutedInk));
  const heading = await createText({
    characters: 'Kleurenpalet',
    font: theme.titleFont,
    size: 40,
    color: headingInk,
    name: 'Palette heading',
  });
  await appendFillText(headLeft, heading);
  headRow.appendChild(headLeft);
  headRow.appendChild(
    await createInterText({
      characters: `${roles.length} merkkleuren`,
      style: 'Regular',
      size: 13,
      color: mutedInk,
      name: 'Palette count',
    }),
  );
  section.appendChild(headRow);

  if (roles.length === 0) {
    section.appendChild(
      await createInterText({
        characters: 'Geen bruikbare kleuren in het brandbook.',
        style: 'Regular',
        size: 14,
        color: mutedInk,
        name: 'Palette empty',
      }),
    );
    return section;
  }

  // Full-width harmony strip — all roles in logical order
  const strip = frame({
    name: 'Colour harmony',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    height: 240,
    gap: 0,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: null,
  });
  section.appendChild(strip);

  const stripWidth = Math.floor(CONTENT_WIDTH / roles.length);
  for (let i = 0; i < roles.length; i += 1) {
    const item = roles[i];
    const blockW =
      i === roles.length - 1
        ? CONTENT_WIDTH - stripWidth * (roles.length - 1)
        : stripWidth;
    const block = frame({
      name: `Harmony – ${item.role}`,
      direction: 'VERTICAL',
      width: blockW,
      height: 240,
      primaryAxis: 'FIXED',
      counterAxis: 'FIXED',
      primaryAlign: 'MAX',
      gap: 4,
      padding: G.sm,
      fill: item.color.rgb,
    });
    const ink = inkOn(theme, item.color.rgb);
    await appendFillText(
      block,
      await createInterText({
        characters: item.role,
        style: 'Semi Bold',
        size: 12,
        color: ink,
        name: 'Role',
      }),
    );
    await appendFillText(
      block,
      await createInterText({
        characters: item.color.name || item.color.hex,
        style: 'Regular',
        size: 11,
        color: ink,
        name: 'Name',
      }),
    );
    await appendFillText(
      block,
      await createInterText({
        characters: item.color.hex,
        style: 'Medium',
        size: 12,
        color: ink,
        name: 'Hex',
      }),
    );
    strip.appendChild(block);
  }

  // Compact meta grid — fixed columns, no WRAP
  const cols = roles.length <= 4 ? roles.length : roles.length <= 6 ? 3 : 4;
  const cardW = Math.floor((CONTENT_WIDTH - G.sm * (cols - 1)) / cols);
  for (let i = 0; i < roles.length; i += cols) {
    const row = frame({
      name: `Colour cards row ${Math.floor(i / cols) + 1}`,
      direction: 'HORIZONTAL',
      width: CONTENT_WIDTH,
      gap: G.sm,
      primaryAxis: 'FIXED',
      counterAxis: 'AUTO',
      fill: null,
    });
    for (let j = i; j < Math.min(i + cols, roles.length); j += 1) {
      row.appendChild(await buildColorCard(roles[j], cardW, theme));
    }
    section.appendChild(row);
  }

  return section;
}

async function buildColorCard(
  item: ColorRole,
  width: number,
  theme: ShowcaseTheme,
): Promise<FrameNode> {
  const card = frame({
    name: `Swatch – ${item.color.name || item.role}`,
    direction: 'VERTICAL',
    width,
    gap: 0,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: surfaceFill(theme),
    cornerRadius: 4,
  });

  const field = frame({
    name: 'Field',
    direction: 'VERTICAL',
    width,
    height: 120,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: item.color.rgb,
  });
  card.appendChild(field);

  const metaFill = surfaceFill(theme);
  const meta = frame({
    name: 'Meta',
    direction: 'VERTICAL',
    width,
    gap: 2,
    padding: { top: 12, bottom: 12, left: 12, right: 12 },
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  const metaInk = inkOn(theme, metaFill);
  const metaMuted = inkOn(theme, metaFill, {
    preferred: brandMutedPreferred(theme),
  });
  await appendFillText(
    meta,
    await createInterText({
      characters: item.role,
      style: 'Medium',
      size: 10,
      color: metaMuted,
      name: 'Role',
    }),
  );
  await appendFillText(
    meta,
    await createInterText({
      characters: item.color.name || item.color.hex,
      style: 'Semi Bold',
      size: 13,
      color: metaInk,
      name: 'Name',
    }),
  );
  await appendFillText(
    meta,
    await createInterText({
      characters: [item.color.hex, item.color.usage].filter(Boolean).join(' · '),
      style: 'Regular',
      size: 11,
      color: metaMuted,
      name: 'Detail',
    }),
  );
  card.appendChild(meta);
  return card;
}

// ——— Typography — editorial two columns ———

async function buildTypeScale(theme: ShowcaseTheme): Promise<FrameNode> {
  const sectionFill = emphasisFill(theme);
  const typeInk = inkOn(theme, sectionFill, { largeText: true });
  const typeMuted = inkOn(theme, sectionFill, {
    preferred: brandMutedPreferred(theme),
  });
  const section = frame({
    name: 'Typografie',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: G.md,
    padding: { top: G.sectionY, bottom: G.sectionY, left: PAD_X, right: PAD_X },
    fill: sectionFill,
  });

  section.appendChild(await sectionLabel('TYPOGRAFIE', typeMuted));
  const heading = await createText({
    characters: 'Typografie',
    font: theme.titleFont,
    size: 40,
    color: typeInk,
    name: 'Type heading',
  });
  await appendFillText(section, heading);

  const columns = frame({
    name: 'Type columns',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.lg,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
    counterAlign: 'MIN',
  });
  section.appendChild(columns);

  const colW = Math.floor((CONTENT_WIDTH - G.lg) / 2);
  const leftSamples = [
    {
      label: 'Display',
      text: theme.brandName || 'Display',
      size: 56,
      font: theme.titleFont,
    },
    {
      label: 'Heading',
      text: theme.domain === 'hospitality' ? 'Het huis van vanavond' : 'Heading — merkverhaal',
      size: 32,
      font: theme.titleFont,
    },
    {
      label: 'Quote',
      text: `“${quoteLine(theme)}”`,
      size: 24,
      font: theme.titleFont,
    },
  ];
  const rightSamples = [
    {
      label: 'Subheading',
      text: theme.domain === 'hospitality'
        ? 'Seizoenskaart met heldere hiërarchie'
        : 'Subheading met heldere hiërarchie',
      size: 20,
      font: await ensureFontStyle(theme.titleFont, 'Semi Bold').catch(() => theme.titleFont),
    },
    {
      label: 'Body',
      text: theme.domain === 'hospitality'
        ? 'Korte, warme zinnen voor menu, reservering en merkverhaal. Scherp genoeg om te scannen, zacht genoeg om te blijven hangen.'
        : 'Body — leesbare tekst voor product of merkverhaal. Kort en scherp.',
      size: 15,
      font: theme.bodyFont,
    },
    {
      label: 'Caption',
      text: 'Caption · meta · labels · herkomst',
      size: 12,
      font: theme.bodyFont,
    },
    {
      label: 'Button',
      text: theme.domain === 'hospitality' ? 'Reserveer een tafel' : 'Button label',
      size: 14,
      font: await ensureFontStyle(theme.titleFont, 'Bold').catch(() => theme.titleFont),
    },
  ];

  columns.appendChild(await buildTypeColumn('Type left', leftSamples, colW, theme, sectionFill));
  columns.appendChild(await buildTypeColumn('Type right', rightSamples, colW, theme, sectionFill));

  return section;
}

async function buildTypeColumn(
  name: string,
  samples: Array<{ label: string; text: string; size: number; font: ResolvedFont }>,
  width: number,
  theme: ShowcaseTheme,
  sectionFill: RgbColor,
): Promise<FrameNode> {
  const typeMuted = inkOn(theme, sectionFill, {
    preferred: brandMutedPreferred(theme),
  });
  const col = frame({
    name,
    direction: 'VERTICAL',
    width,
    gap: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });

  for (const sample of samples) {
    const row = frame({
      name: `Type – ${sample.label}`,
      direction: 'VERTICAL',
      width,
      gap: 6,
      primaryAxis: 'AUTO',
      counterAxis: 'FIXED',
      fill: null,
    });
    await appendFillText(
      row,
      await createInterText({
        characters: `${sample.label}  ·  ${sample.size}px`,
        style: 'Medium',
        size: 10,
        color: typeMuted,
        name: 'Type meta',
      }),
    );
    const specimen = await createText({
      characters: sample.text,
      font: sample.font,
      size: sample.size,
      color: sample.size >= 18
        ? inkOn(theme, sectionFill, { largeText: true })
        : inkOn(theme, sectionFill),
      name: `${sample.label} specimen`,
    });
    if (sample.label === 'Quote' || sample.label === 'Body') {
      specimen.lineHeight = { unit: 'PERCENT', value: sample.label === 'Quote' ? 120 : 140 };
    }
    await appendFillText(row, specimen);
    col.appendChild(row);
  }
  return col;
}

function quoteLine(theme: ShowcaseTheme): string {
  if (theme.domain === 'hospitality') {
    return (
      theme.analysis.toneOfVoice[0] ||
      'Verrassend vertrouwd — elke avond opnieuw'
    );
  }
  return (
    theme.analysis.toneOfVoice[0] ||
    theme.analysis.visualStyle[0] ||
    theme.analysis.summary.trim().slice(0, 72) ||
    'Heldere merken maken betere keuzes'
  );
}

// ——— Brand components ———

async function buildComponents(theme: ShowcaseTheme): Promise<FrameNode> {
  const sectionFill = surfaceFill(theme);
  const headingInk = inkOn(theme, sectionFill, { largeText: true });
  const mutedInk = inkOn(theme, sectionFill, {
    preferred: brandMutedPreferred(theme),
  });
  const section = frame({
    name: 'Componenten',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: G.md,
    padding: { top: G.sectionY, bottom: G.sectionY, left: PAD_X, right: PAD_X },
    fill: sectionFill,
  });

  section.appendChild(await sectionLabel('COMPONENTEN', mutedInk));
  const heading = await createText({
    characters: 'Componenten',
    font: theme.titleFont,
    size: 40,
    color: headingInk,
    name: 'Components heading',
  });
  await appendFillText(section, heading);
  const lead = await createText({
    characters: theme.domain === 'hospitality'
      ? 'UI-blokken alsof ze rechtstreeks van de website komen — menu, reservering, gerecht en quote.'
      : 'UI-blokken klaar voor productie: navigatie, acties en contentkaarten.',
    font: theme.bodyFont,
    size: 15,
    color: mutedInk,
    name: 'Components lead',
  });
  await appendFillText(section, lead);

  section.appendChild(await buildNavSample(theme));

  const buttons = frame({
    name: 'Buttons',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.sm,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
  section.appendChild(buttons);

  const primaryLabel = theme.domain === 'hospitality' ? 'Reserveer een tafel' : 'Primary';
  const accentLabel = theme.domain === 'hospitality' ? 'Bekijk het menu' : 'Accent';
  const primaryFill = theme.accent ?? theme.primary;
  buttons.appendChild(
    await createButton({
      label: primaryLabel,
      font: theme.titleFont,
      fill: primaryFill,
      name: 'Primary CTA',
      textCandidates: theme.textCandidates,
    }),
  );
  buttons.appendChild(
    await createButton({
      label: accentLabel,
      font: theme.titleFont,
      fill: theme.primary,
      name: 'Accent CTA',
      textCandidates: theme.textCandidates,
    }),
  );
  buttons.appendChild(
    await createButton({
      label: theme.domain === 'hospitality' ? 'Bel ons' : 'Secondary',
      font: theme.titleFont,
      fill: theme.secondary ?? theme.primary,
      outlined: true,
      name: 'Secondary CTA',
      textCandidates: theme.textCandidates,
      surfaceColor: surfaceFill(theme),
    }),
  );

  // Showcase sizes — never shrink to fit. Page height grows instead.
  if (theme.domain === 'hospitality') {
    section.appendChild(
      createComponentRow('Component row 1', [
        await buildMenuCard(theme, 520),
        await buildReservationCard(theme, 420),
      ]),
    );
    section.appendChild(
      createComponentRow('Component row 2', [
        await buildDishCard(theme, 560),
        await buildQuoteCard(theme, 520),
      ]),
    );
  } else {
    const cardW = Math.floor((CONTENT_WIDTH - G.md) / 2);
    section.appendChild(
      createComponentRow('Component row 1', [
        await buildFeatureCard(theme, cardW, 'Feature'),
        await buildFeatureCard(theme, cardW, 'Service'),
      ]),
    );
    section.appendChild(
      createComponentRow('Component row 2', [
        await buildQuoteCard(theme, cardW),
        await buildStatCard(theme, cardW),
      ]),
    );
  }

  return section;
}

function createComponentRow(name: string, cards: FrameNode[]): FrameNode {
  const row = frame({
    name,
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.md,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    counterAlign: 'MIN',
    fill: null,
  });
  for (const card of cards) {
    row.appendChild(card);
  }
  return row;
}

async function buildNavSample(theme: ShowcaseTheme): Promise<FrameNode> {
  const navFill = surfaceFill(theme);
  const navInk = inkOn(theme, navFill);
  const navMuted = inkOn(theme, navFill, {
    preferred: brandMutedPreferred(theme),
  });
  const active = theme.accent?.rgb ?? theme.primary?.rgb ?? navInk;
  const nav = frame({
    name: 'Navigation',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    primaryAlign: 'SPACE_BETWEEN',
    counterAlign: 'CENTER',
    padding: { top: 18, bottom: 18, left: G.md, right: G.md },
    gap: G.sm,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: navFill,
    cornerRadius: 4,
  });
  nav.strokes = [{ type: 'SOLID', color: STRUCTURAL.border }];
  nav.strokeWeight = 1;

  const brandBox = frame({
    name: 'Nav brand box',
    direction: 'VERTICAL',
    width: 320,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFillText(
    brandBox,
    await createText({
      characters: theme.brandName || 'Brand',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 18,
      color: navInk,
      name: 'Nav brand',
    }),
  );
  nav.appendChild(brandBox);

  const links = frame({
    name: 'Nav links',
    direction: 'HORIZONTAL',
    gap: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'AUTO',
    fill: null,
  });
  const items =
    theme.domain === 'hospitality'
      ? ['Menu', 'Reserveren', 'Over ons', 'Contact']
      : ['Work', 'About', 'Services', 'Contact'];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const isActive = index === 0;
    const link = frame({
      name: `Nav – ${item}`,
      direction: 'VERTICAL',
      gap: 4,
      counterAlign: 'CENTER',
      fill: null,
    });
    link.appendChild(
      await createInterText({
        characters: item,
        style: isActive ? 'Semi Bold' : 'Medium',
        size: 13,
        color: isActive ? active : navMuted,
        name: `Nav label – ${item}`,
      }),
    );
    if (isActive) {
      link.appendChild(
        frame({
          name: 'Active underline',
          direction: 'HORIZONTAL',
          width: Math.max(item.length * 7, 28),
          height: 2,
          primaryAxis: 'FIXED',
          counterAxis: 'FIXED',
          fill: active,
        }),
      );
    }
    links.appendChild(link);
  }
  nav.appendChild(links);
  return nav;
}

async function buildMenuCard(
  theme: ShowcaseTheme,
  width: number,
): Promise<FrameNode> {
  const card = baseCard('Menu card', width, theme);
  const ink = cardInk(theme);
  const muted = cardMuted(theme);
  const priceInk = theme.accent?.rgb
    ? inkOn(theme, surfaceFill(theme), { preferred: theme.accent.rgb })
    : ink;
  const innerW = width - G.md * 2;
  const priceColW = 48;
  const copyW = innerW - G.sm - priceColW;

  await appendFillText(
    card,
    await createInterText({
      characters: 'À LA CARTE',
      style: 'Medium',
      size: 11,
      color: muted,
      name: 'Eyebrow',
    }),
  );
  const title = await createText({
    characters: 'Menu du soir',
    font: theme.titleFont,
    size: 24,
    color: cardInk(theme, true),
    name: 'Menu title',
  });
  await appendFillText(card, title);
  await appendFillText(
    card,
    await createInterText({
      characters: 'Seizoensgebonden · dagelijks aangepast',
      style: 'Regular',
      size: 12,
      color: muted,
      name: 'Menu subtitle',
    }),
  );

  const items: Array<[string, string, string]> = [
    ['Terrine van de chef', 'huisgemaakt, seizoenspickles', '€16'],
    ['Kabeljauw à la meunière', 'boter, citroen, kappertjes', '€29'],
    ['Entrecôte grillé', 'saus au poivre, frietjes', '€34'],
    ['Tarte tatin', 'crème fraîche, karamel', '€12'],
  ];

  for (let i = 0; i < items.length; i += 1) {
    const [name, detail, price] = items[i];
    if (i > 0) {
      const div = frame({
        name: 'Menu divider',
        direction: 'HORIZONTAL',
        width: innerW,
        height: 1,
        primaryAxis: 'FIXED',
        counterAxis: 'FIXED',
        fill: STRUCTURAL.border,
      });
      card.appendChild(div);
    }
    const row = frame({
      name: 'Menu row',
      direction: 'HORIZONTAL',
      width: innerW,
      gap: G.sm,
      primaryAxis: 'FIXED',
      counterAxis: 'AUTO',
      primaryAlign: 'SPACE_BETWEEN',
      counterAlign: 'MIN',
      fill: null,
    });
    const copy = frame({
      name: 'Menu copy',
      direction: 'VERTICAL',
      width: copyW,
      gap: 2,
      primaryAxis: 'AUTO',
      counterAxis: 'FIXED',
      fill: null,
    });
    const dish = await createText({
      characters: name,
      font: theme.bodyFont,
      size: 14,
      color: ink,
      name: 'Dish',
    });
    await appendFillText(copy, dish);
    await appendFillText(
      copy,
      await createInterText({
        characters: detail,
        style: 'Regular',
        size: 11,
        color: muted,
        name: 'Dish detail',
      }),
    );
    row.appendChild(copy);
    const priceNode = await createInterText({
      characters: price,
      style: 'Semi Bold',
      size: 14,
      color: priceInk,
      name: 'Price tag',
    });
    row.appendChild(priceNode);
    card.appendChild(row);
  }
  return card;
}

async function buildReservationCard(
  theme: ShowcaseTheme,
  width: number,
): Promise<FrameNode> {
  const fill = emphasisFill(theme);
  const ink = inkOn(theme, fill);
  const muted = inkOn(theme, fill, { preferred: brandMutedPreferred(theme) });
  const fieldFill = surfaceFill(theme);
  const fieldInk = inkOn(theme, fieldFill);
  const fieldMuted = inkOn(theme, fieldFill, {
    preferred: brandMutedPreferred(theme),
  });

  const card = frame({
    name: 'Reservation card',
    direction: 'VERTICAL',
    width,
    gap: G.sm,
    padding: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill,
    cornerRadius: 4,
  });
  await appendFillText(
    card,
    await createInterText({
      characters: 'RESERVEREN',
      style: 'Medium',
      size: 11,
      color: muted,
      name: 'Eyebrow',
    }),
  );
  const title = await createText({
    characters: 'Tafel voor vanavond?',
    font: theme.titleFont,
    size: 26,
    color: ink,
    name: 'Reservation title',
  });
  await appendFillText(card, title);

  const fields = [
    ['Datum', 'Vrijdag 7 maart'],
    ['Tijd', '19:30'],
    ['Gasten', '2 personen'],
  ] as const;
  for (const [label, value] of fields) {
    const field = frame({
      name: `Field – ${label}`,
      direction: 'VERTICAL',
      width: width - G.md * 2,
      gap: 4,
      padding: { top: 10, bottom: 10, left: 12, right: 12 },
      primaryAxis: 'AUTO',
      counterAxis: 'FIXED',
      fill: fieldFill,
      cornerRadius: 2,
    });
    await appendFillText(
      field,
      await createInterText({
        characters: label.toUpperCase(),
        style: 'Medium',
        size: 10,
        color: fieldMuted,
        name: 'Field label',
      }),
    );
    await appendFillText(
      field,
      await createInterText({
        characters: value,
        style: 'Semi Bold',
        size: 14,
        color: fieldInk,
        name: 'Field value',
      }),
    );
    card.appendChild(field);
  }

  card.appendChild(
    await createButton({
      label: 'Reserveer nu',
      font: theme.titleFont,
      fill: theme.accent ?? null,
      outlined: !theme.accent,
      name: 'Reservation CTA',
      textCandidates: theme.textCandidates,
      surfaceColor: fill,
    }),
  );
  return card;
}

async function buildDishCard(
  theme: ShowcaseTheme,
  width: number,
): Promise<FrameNode> {
  const card = baseCard('Dish card', width, theme);
  const mediaFill =
    theme.colors.find((c) =>
      /taupe|C2B5A2|olive|8D8B7E/i.test(`${c.name} ${c.hex}`),
    )?.rgb ??
    theme.accent?.rgb ??
    theme.secondary?.rgb ??
    surfaceFill(theme);
  const media = frame({
    name: 'Dish image',
    direction: 'VERTICAL',
    width: width - G.md * 2,
    height: 240,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    primaryAlign: 'MAX',
    counterAlign: 'MIN',
    padding: G.sm,
    gap: 4,
    fill: mediaFill,
    cornerRadius: 4,
  });
  media.clipsContent = true;
  const mediaInk = inkOn(theme, mediaFill);
  await appendFillText(
    media,
    await createInterText({
      characters: 'FOOD CLOSE-UP',
      style: 'Medium',
      size: 10,
      color: mediaInk,
      name: 'Shot type',
    }),
  );
  await appendFillText(
    media,
    await createInterText({
      characters: 'Entrecôte · saus au poivre',
      style: 'Semi Bold',
      size: 13,
      color: mediaInk,
      name: 'Shot caption',
    }),
  );
  card.appendChild(media);

  await appendFillText(
    card,
    await createInterText({
      characters: 'HOOFDGERECHT',
      style: 'Medium',
      size: 11,
      color: cardMuted(theme),
      name: 'Category',
    }),
  );
  const title = await createText({
    characters: 'Entrecôte grillé',
    font: theme.titleFont,
    size: 22,
    color: cardInk(theme, true),
    name: 'Dish title',
  });
  await appendFillText(card, title);
  const body = await createText({
    characters:
      'Iers rund, saus au poivre, huisgemaakte frietjes en salade verte.',
    font: theme.bodyFont,
    size: 13,
    color: cardMuted(theme),
    name: 'Dish body',
  });
  await appendFillText(card, body);

  const footer = frame({
    name: 'Dish footer',
    direction: 'HORIZONTAL',
    width: width - G.md * 2,
    gap: G.sm,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    primaryAlign: 'SPACE_BETWEEN',
    counterAlign: 'CENTER',
    fill: null,
  });
  const priceFill = theme.accent?.rgb ?? theme.primary?.rgb ?? STRUCTURAL.text;
  const price = frame({
    name: 'Price tag',
    direction: 'HORIZONTAL',
    padding: { top: G.xs, bottom: G.xs, left: 12, right: 12 },
    fill: priceFill,
    cornerRadius: 2,
  });
  price.appendChild(
    await createInterText({
      characters: '€34',
      style: 'Bold',
      size: 13,
      color: inkOn(theme, priceFill, { largeText: true }),
      name: 'Price',
    }),
  );
  footer.appendChild(price);
  const noteBox = frame({
    name: 'Wine note box',
    direction: 'VERTICAL',
    width: Math.max(width - G.md * 2 - 72 - G.sm, 80),
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFillText(
    noteBox,
    await createInterText({
      characters: 'Aanbevolen wijn · Bordeaux',
      style: 'Regular',
      size: 11,
      color: cardMuted(theme),
      name: 'Wine note',
    }),
  );
  footer.appendChild(noteBox);
  card.appendChild(footer);
  return card;
}

async function buildQuoteCard(
  theme: ShowcaseTheme,
  width: number,
): Promise<FrameNode> {
  const fill =
    theme.secondary && !relativeIsLight(theme.secondary.rgb)
      ? theme.secondary.rgb
      : emphasisFill(theme);
  const ink = inkOn(theme, fill, { largeText: true });
  const muted = inkOn(theme, fill, { preferred: brandMutedPreferred(theme) });
  const card = frame({
    name: 'Quote',
    direction: 'VERTICAL',
    width,
    gap: G.sm,
    padding: { top: G.lg, bottom: G.lg, left: G.md, right: G.md },
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill,
    cornerRadius: 4,
  });

  card.appendChild(
    await createInterText({
      characters: '“',
      style: 'Bold',
      size: 48,
      color: theme.accent?.rgb
        ? inkOn(theme, fill, { preferred: theme.accent.rgb, largeText: true })
        : ink,
      name: 'Quote mark',
    }),
  );
  const quote = await createText({
    characters: quoteLine(theme),
    font: theme.titleFont,
    size: 24,
    color: ink,
    name: 'Quote text',
  });
  quote.lineHeight = { unit: 'PERCENT', value: 124 };
  await appendFillText(card, quote);
  card.appendChild(hairline(theme, Math.min(width - G.md * 2, 120)));
  await appendFillText(
    card,
    await createInterText({
      characters: theme.brandName || 'Brand',
      style: 'Medium',
      size: 12,
      color: muted,
      name: 'Quote attribution',
    }),
  );
  return card;
}

async function buildFeatureCard(
  theme: ShowcaseTheme,
  width: number,
  kind: string,
): Promise<FrameNode> {
  const card = baseCard(`${kind} card`, width, theme);
  await appendFillText(
    card,
    await createInterText({
      characters: kind.toUpperCase(),
      style: 'Medium',
      size: 11,
      color: cardMuted(theme),
      name: 'Eyebrow',
    }),
  );
  const title = await createText({
    characters:
      theme.analysis.visualStyle[0] ||
      theme.analysis.toneOfVoice[0] ||
      'Merkcomponent',
    font: theme.titleFont,
    size: 22,
    color: cardInk(theme, true),
    name: 'Feature title',
  });
  await appendFillText(card, title);
  const body = await createText({
    characters:
      theme.analysis.layoutGuidelines[0] ||
      theme.analysis.summary.trim().slice(0, 100) ||
      'Component afgestemd op de huisstijl.',
    font: theme.bodyFont,
    size: 14,
    color: cardMuted(theme),
    name: 'Feature body',
  });
  await appendFillText(card, body);
  return card;
}

async function buildStatCard(
  theme: ShowcaseTheme,
  width: number,
): Promise<FrameNode> {
  const card = baseCard('Stat card', width, theme);
  const surface = surfaceFill(theme);
  const value = await createText({
    characters: '01',
    font: theme.titleFont,
    size: 56,
    color: inkOn(theme, surface, {
      preferred: theme.primary?.rgb ?? null,
      largeText: true,
    }),
    name: 'Stat value',
  });
  await appendFillText(card, value);
  const label = await createText({
    characters: theme.analysis.visualStyle[0] || 'Design principle',
    font: theme.bodyFont,
    size: 14,
    color: cardMuted(theme),
    name: 'Stat label',
  });
  await appendFillText(card, label);
  return card;
}

function baseCard(
  name: string,
  width: number,
  theme: ShowcaseTheme,
): FrameNode {
  const fill = surfaceFill(theme);
  const card = frame({
    name,
    direction: 'VERTICAL',
    width,
    gap: G.sm,
    padding: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill,
    cornerRadius: 4,
  });
  card.strokes = [{ type: 'SOLID', color: STRUCTURAL.border }];
  card.strokeWeight = 1;
  card.setPluginData('surfaceFill', '1');
  return card;
}

function cardInk(theme: ShowcaseTheme, largeText = false): RgbColor {
  return inkOn(theme, surfaceFill(theme), { largeText });
}

function cardMuted(theme: ShowcaseTheme): RgbColor {
  return inkOn(theme, surfaceFill(theme), {
    preferred: brandMutedPreferred(theme),
  });
}

// ——— Imagery — photographic direction ———

async function buildImagery(theme: ShowcaseTheme): Promise<FrameNode> {
  const sectionFill = surfaceFill(theme);
  const sectionInk = inkOn(theme, sectionFill, { largeText: true });
  const sectionMuted = inkOn(theme, sectionFill, {
    preferred: brandMutedPreferred(theme),
  });
  const section = frame({
    name: 'Imagery',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: G.md,
    padding: { top: G.sectionY, bottom: G.sectionY, left: PAD_X, right: PAD_X },
    fill: sectionFill,
  });

  section.appendChild(await sectionLabel('BEELDRICHTING', sectionMuted));
  const heading = await createText({
    characters: 'Beeldrichting',
    font: theme.titleFont,
    size: 40,
    color: sectionInk,
    name: 'Imagery heading',
  });
  await appendFillText(section, heading);
  const lead = await createText({
    characters: theme.domain === 'hospitality'
      ? 'Fotografie met gastronomische warmte: sfeer, close-up, editorial crop en detail — nooit generieke stock.'
      : 'Beeld dat de merktonaliteit draagt: sfeer, detail, editorial crop en product.',
    font: theme.bodyFont,
    size: 15,
    color: sectionMuted,
    name: 'Imagery lead',
  });
  await appendFillText(section, lead);

  const lightBrand =
    theme.colors.find((c) => relativeIsLight(c.rgb))?.rgb ?? surfaceFill(theme);
  const midBrand =
    theme.colors.find((c) => !relativeIsLight(c.rgb) && !isDark(c.rgb))?.rgb ??
    theme.secondary?.rgb ??
    lightBrand;
  const darkBrand = emphasisFill(theme);
  const accentSurface = readableBrandSurface(theme, theme.accent?.rgb ?? midBrand);

  const row1 = frame({
    name: 'Imagery row 1',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.sm,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
  section.appendChild(row1);

  const heroW = Math.floor((CONTENT_WIDTH - G.sm) * 0.64);
  const closeW = CONTENT_WIDTH - G.sm - heroW;
  row1.appendChild(
    await buildImageTile(theme, {
      label: 'Hero photography',
      subtitle: theme.domain === 'hospitality'
        ? 'Restaurant atmosphere · warm licht'
        : 'Brand atmosphere · editorial space',
      w: heroW,
      h: 420,
      fill: darkBrand,
    }),
  );
  row1.appendChild(
    await buildImageTile(theme, {
      label: 'Food close-up',
      subtitle: theme.domain === 'hospitality'
        ? 'Borddetail · textuur · plating'
        : 'Product detail · craft',
      w: closeW,
      h: 420,
      fill: readableBrandSurface(theme, midBrand).fill,
    }),
  );

  const row2 = frame({
    name: 'Imagery row 2',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.sm,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
  section.appendChild(row2);

  const third = Math.floor((CONTENT_WIDTH - G.sm * 2) / 3);
  row2.appendChild(
    await buildImageTile(theme, {
      label: 'Editorial crop',
      subtitle: 'Asymmetrisch · ademruimte · stil leven',
      w: third,
      h: 280,
      fill: accentSurface.fill,
    }),
  );
  row2.appendChild(
    await buildImageTile(theme, {
      label: theme.domain === 'hospitality' ? 'Restaurant atmosphere' : 'Environment',
      subtitle: theme.domain === 'hospitality'
        ? 'Interieur · hout · linnen · kaarslicht'
        : 'Context · materialiteit',
      w: third,
      h: 280,
      fill: midBrand,
    }),
  );
  row2.appendChild(
    await buildImageTile(theme, {
      label: 'Product detail',
      subtitle: theme.domain === 'hospitality'
        ? 'Glaswerk · servies · handen aan het werk'
        : 'Detail · touchpoints',
      w: CONTENT_WIDTH - third * 2 - G.sm * 2,
      h: 280,
      fill: lightBrand,
    }),
  );

  return section;
}

async function buildImageTile(
  theme: ShowcaseTheme,
  options: {
    label: string;
    subtitle: string;
    w: number;
    h: number;
    fill: RgbColor;
  },
): Promise<FrameNode> {
  const tile = frame({
    name: `Image – ${options.label}`,
    direction: 'VERTICAL',
    width: options.w,
    height: options.h,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    primaryAlign: 'MAX',
    gap: 4,
    padding: G.sm,
    fill: options.fill,
    cornerRadius: 4,
  });
  // Fixed photo placeholder — clip labels to the tile, never scale the page.
  tile.clipsContent = true;
  const ink = inkOn(theme, options.fill);
  await appendFillText(
    tile,
    await createInterText({
      characters: options.label.toUpperCase(),
      style: 'Semi Bold',
      size: 11,
      color: ink,
      name: 'Image label',
    }),
  );
  await appendFillText(
    tile,
    await createInterText({
      characters: options.subtitle,
      style: 'Regular',
      size: 12,
      color: ink,
      name: 'Image hint',
    }),
  );
  return tile;
}

// ——— Do / Don't ———

async function buildRules(theme: ShowcaseTheme): Promise<FrameNode> {
  const section = frame({
    name: 'Design rules',
    direction: 'VERTICAL',
    width: FRAME_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: G.md,
    padding: { top: G.sectionY, bottom: 80, left: PAD_X, right: PAD_X },
    fill: surfaceFill(theme),
  });

  const headingInk = inkOn(theme, surfaceFill(theme), { largeText: true });
  section.appendChild(await sectionLabel('DO & DON’T', cardMuted(theme)));
  const heading = await createText({
    characters: 'Do & Don’t',
    font: theme.titleFont,
    size: 40,
    color: headingInk,
    name: 'Rules heading',
  });
  await appendFillText(section, heading);

  const row = frame({
    name: 'Rules row',
    direction: 'HORIZONTAL',
    width: CONTENT_WIDTH,
    gap: G.md,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
  section.appendChild(row);

  const colW = Math.floor((CONTENT_WIDTH - G.md) / 2);
  const dos = (theme.analysis.dos ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);
  const donts = (theme.analysis.donts ?? [])
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 4);

  row.appendChild(
    await buildRuleColumn('Do', '✓', dos.length > 0 ? dos : defaultDos(theme), {
      width: colW,
      accent: theme.primary?.rgb ?? hexToRgb('#000000'),
      theme,
    }),
  );
  row.appendChild(
    await buildRuleColumn(
      "Don't",
      '✕',
      donts.length > 0 ? donts : defaultDonts(theme),
      {
        width: colW,
        accent: theme.accent?.rgb ?? theme.primary?.rgb ?? hexToRgb('#262625'),
        theme,
      },
    ),
  );

  return section;
}

function defaultDos(theme: ShowcaseTheme): string[] {
  if (theme.domain === 'hospitality') {
    return [
      'Gebruik warme merkkleuren met voldoende contrast',
      'Houd witruimte rustig — laat het bord ademen',
      'Typografie in vaste schaal: menu, quote, CTA',
    ];
  }
  return [
    theme.analysis.layoutGuidelines[0] || 'Gebruik merkkleuren met contrast',
    theme.analysis.whitespaceNotes?.[0] || 'Houd witruimte functioneel',
    'Typografie in vaste schaal aanhouden',
  ].filter(Boolean);
}

function defaultDonts(theme: ShowcaseTheme): string[] {
  if (theme.domain === 'hospitality') {
    return [
      'Geen willekeurige kleuren buiten het palet',
      'Geen rommelige hiërarchie op de kaart',
      'Geen koude stockfoto’s zonder merkrichting',
    ];
  }
  return [
    theme.analysis.donts?.[0] || 'Geen willekeurige kleuren buiten het palet',
    'Geen rommelige hiërarchie',
    'Geen generieke stock zonder merkrichting',
  ];
}

async function buildRuleColumn(
  title: string,
  mark: string,
  items: string[],
  options: { width: number; accent: RgbColor; theme: ShowcaseTheme },
): Promise<FrameNode> {
  const colFill = surfaceFill(options.theme);
  const col = frame({
    name: `Rules – ${title}`,
    direction: 'VERTICAL',
    width: options.width,
    gap: G.sm,
    padding: G.md,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: colFill,
    cornerRadius: 4,
  });
  col.strokes = [{ type: 'SOLID', color: STRUCTURAL.border }];
  col.strokeWeight = 1;

  const head = frame({
    name: 'Rule head',
    direction: 'HORIZONTAL',
    gap: G.xs,
    counterAlign: 'CENTER',
    fill: null,
  });
  const badge = frame({
    name: 'Badge',
    direction: 'HORIZONTAL',
    primaryAlign: 'CENTER',
    counterAlign: 'CENTER',
    width: 24,
    height: 24,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: options.accent,
    cornerRadius: 12,
  });
  badge.appendChild(
    await createInterText({
      characters: mark,
      style: 'Bold',
      size: 12,
      color: inkOn(options.theme, options.accent),
      name: 'Mark',
    }),
  );
  head.appendChild(badge);
  const colInk = inkOn(options.theme, colFill, { largeText: true });
  const itemInk = inkOn(options.theme, colFill);
  const markInk = inkOn(options.theme, colFill, {
    preferred: options.accent,
  });
  head.appendChild(
    await createText({
      characters: title,
      font: options.theme.titleFont,
      size: 22,
      color: colInk,
      name: 'Rule title',
    }),
  );
  col.appendChild(head);

  const innerW = options.width - G.md * 2;
  const markW = 16;
  for (const item of items) {
    const row = frame({
      name: 'Rule item',
      direction: 'HORIZONTAL',
      width: innerW,
      gap: G.xs,
      primaryAxis: 'FIXED',
      counterAxis: 'AUTO',
      counterAlign: 'MIN',
      fill: null,
    });
    row.appendChild(
      await createInterText({
        characters: mark,
        style: 'Bold',
        size: 13,
        color: markInk,
        name: 'Item mark',
      }),
    );
    const textBox = frame({
      name: 'Rule text',
      direction: 'VERTICAL',
      width: Math.max(innerW - markW - G.xs, 40),
      primaryAxis: 'AUTO',
      counterAxis: 'FIXED',
      fill: null,
    });
    await appendFillText(
      textBox,
      await createText({
        characters: item,
        font: options.theme.bodyFont,
        size: 14,
        color: itemInk,
        name: 'Item text',
      }),
    );
    row.appendChild(textBox);
    col.appendChild(row);
  }

  return col;
}
