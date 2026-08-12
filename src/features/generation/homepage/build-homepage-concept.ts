import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import {
  createAutoLayoutFrame,
  ensureFillWidth,
} from '../helpers/auto-layout';
import { resolveBrandTheme, type BrandTheme } from '../helpers/brand-theme';
import { createButton, createImagePlaceholder } from '../helpers/button';
import {
  STRUCTURAL,
  getReadableTextColor,
  relativeLuminance,
  type RgbColor,
  type UsableBrandColor,
} from '../helpers/colors';
import { ensureFontStyle } from '../helpers/fonts';
import {
  applyTextFillWidth,
  createInterText,
  createText,
  makeTextFillWidth,
} from '../helpers/text';

const PAGE_WIDTH = 1440;
const PAD_X = 80;
const CONTENT_WIDTH = PAGE_WIDTH - PAD_X * 2;
const SECTION_Y = 88;
const GAP = 24;

export type BuiltHomepageConcept = {
  frame: FrameNode;
  frameName: string;
};

/** Homepage-only palette derived from brand analysis colors (no new hues). */
type HomePalette = {
  light: RgbColor;
  surface: RgbColor;
  mid: RgbColor;
  dark: RgbColor;
  accent: RgbColor;
  candidates: RgbColor[];
  primaryFill: UsableBrandColor | null;
  accentFill: UsableBrandColor | null;
};

type Domain = 'hospitality' | 'general';

export async function buildHomepageConceptFrame(
  analysis: BrandAnalysisResult,
): Promise<BuiltHomepageConcept> {
  const theme = await resolveBrandTheme(analysis);
  const palette = resolveHomePalette(theme);
  const domain = detectDomain(theme);
  const brandLabel = theme.brandName || 'Merknaam';
  const frameName = theme.brandName
    ? `${theme.brandName} – Homepageconcept`
    : 'Homepageconcept';

  const root = createAutoLayoutFrame({
    name: frameName,
    direction: 'VERTICAL',
    width: PAGE_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: 0,
    fill: palette.light,
  });

  const sections = [
    await buildSiteHeader(theme, palette, brandLabel, domain),
    await buildHero(theme, palette, domain),
    await buildIntro(theme, palette, domain),
    await buildCards(theme, palette, domain),
    await buildQuoteBreak(theme, palette, domain),
    await buildAtmosphere(theme, palette, domain),
    await buildCta(theme, palette, domain),
    await buildFooter(theme, palette, brandLabel, domain),
  ];

  for (const section of sections) {
    root.appendChild(section);
    ensureFillWidth(section);
  }

  // Technical / missing-analysis notes stay off the design surface.
  return { frame: root, frameName };
}

// ——— Palette (analysis colors only) ———

function resolveHomePalette(theme: BrandTheme): HomePalette {
  const colors = theme.usableColors;
  const sorted = [...colors].sort(
    (a, b) => relativeLuminance(a.rgb) - relativeLuminance(b.rgb),
  );
  const light =
    sorted.filter((c) => relativeLuminance(c.rgb) > 0.72).pop()?.rgb ??
    theme.usableColors.find((c) => relativeLuminance(c.rgb) > 0.55)?.rgb ??
    STRUCTURAL.pageBackground;
  const dark =
    sorted.find((c) => relativeLuminance(c.rgb) < 0.28)?.rgb ??
    theme.primary?.rgb ??
    STRUCTURAL.text;
  const mid =
    colors.find(
      (c) =>
        relativeLuminance(c.rgb) >= 0.28 &&
        relativeLuminance(c.rgb) <= 0.72,
    )?.rgb ??
    theme.primary?.rgb ??
    soften(dark, 0.45);
  const accent =
    theme.accent?.rgb ??
    colors.find((c) => isWarmAccent(c) && relativeLuminance(c.rgb) < 0.65)?.rgb ??
    theme.primary?.rgb ??
    mid;
  const surface =
    colors.find(
      (c) =>
        relativeLuminance(c.rgb) > 0.78 &&
        relativeLuminance(c.rgb) < 0.96 &&
        c.rgb !== light,
    )?.rgb ?? soften(light, 0.35);

  const candidates = [
    ...colors.map((c) => c.rgb),
    STRUCTURAL.text,
    STRUCTURAL.pageBackground,
  ];

  return {
    light,
    surface,
    mid,
    dark,
    accent,
    candidates,
    primaryFill: theme.primary,
    accentFill: theme.accent ?? theme.primary,
  };
}

function isWarmAccent(color: UsableBrandColor): boolean {
  return /gold|bruin|brown|matte|accent|terracotta|copper|956B3D|cta/i.test(
    `${color.name} ${color.hex} ${color.usage}`,
  );
}

function detectDomain(theme: BrandTheme): Domain {
  const blob = [
    theme.brandName,
    theme.summary,
    ...theme.toneNotes,
    ...theme.visualNotes,
    ...theme.imageNotes,
  ]
    .join(' ')
    .toLowerCase();
  if (
    /restaurant|bistro|bistrot|café|cafe|hotel|bar|food|keuken|cuisine|dining|hospitality|menu|wijn|wine|gastvrij/.test(
      blob,
    )
  ) {
    return 'hospitality';
  }
  return 'general';
}

// ——— Sections ———

async function buildSiteHeader(
  theme: BrandTheme,
  palette: HomePalette,
  brandLabel: string,
  domain: Domain,
): Promise<FrameNode> {
  const header = verticalSection('Header', palette.light, {
    top: 22,
    bottom: 22,
    gap: 0,
  });

  const row = horizontalRow('Header row', CONTENT_WIDTH, 24);
  row.primaryAxisAlignItems = 'SPACE_BETWEEN';
  row.counterAxisAlignItems = 'CENTER';

  const brand = await createText({
    characters: brandLabel,
    font: await ensureFontStyle(theme.titleFont, 'Bold'),
    size: 20,
    color: ink(palette, palette.light),
    name: 'Merknaam',
  });
  row.appendChild(brand);

  const nav = createAutoLayoutFrame({
    name: 'Navigatie',
    direction: 'HORIZONTAL',
    gap: 28,
    counterAlign: 'CENTER',
    fill: null,
  });
  const items =
    domain === 'hospitality'
      ? ['Menu', 'Reserveren', 'Over', 'Contact']
      : ['Werk', 'Over', 'Diensten', 'Contact'];
  for (const item of items) {
    nav.appendChild(
      await createInterText({
        characters: item,
        style: 'Medium',
        size: 14,
        color: ink(palette, palette.light, true),
        name: `Nav – ${item}`,
      }),
    );
  }
  row.appendChild(nav);

  row.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Reserveer' : 'Contact',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      name: 'Header CTA',
      textCandidates: palette.candidates,
      surfaceColor: palette.light,
    }),
  );

  header.appendChild(row);
  return header;
}

async function buildHero(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const hero = verticalSection('Hero', palette.dark, {
    top: 56,
    bottom: 56,
    gap: 32,
  });

  const row = horizontalRow('Hero body', CONTENT_WIDTH, 40);
  row.counterAxisAlignItems = 'MIN';

  const imageW = Math.floor(CONTENT_WIDTH * 0.62);
  const copyW = CONTENT_WIDTH - imageW - 40;

  const image = await createImagePlaceholder({
    width: imageW,
    height: 520,
    label:
      domain === 'hospitality'
        ? 'Restaurant sfeer · warm licht'
        : shortLine(theme.imageNotes[0] || 'Merkbeeld', 48),
    fill: palette.mid,
    textCandidates: palette.candidates,
  });

  const copy = createAutoLayoutFrame({
    name: 'Hero copy',
    direction: 'VERTICAL',
    width: copyW,
    gap: 20,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });

  await appendFill(
    copy,
    await createInterText({
      characters: (
        domain === 'hospitality'
          ? 'GASTRONOMIE · SFEER'
          : shortLine(theme.toneNotes[0] || theme.visualNotes[0] || 'IDENTITEIT', 36)
      ).toUpperCase(),
      style: 'Medium',
      size: 12,
      color: ink(palette, palette.dark, true),
      name: 'Eyebrow',
    }),
  );

  const headline =
    domain === 'hospitality'
      ? theme.brandName
        ? `${theme.brandName}`
        : 'Een tafel voor vanavond'
      : theme.brandName || 'Welkom';
  const headingNode = await createText({
    characters: headline,
    font: theme.titleFont,
    size: 64,
    color: ink(palette, palette.dark),
    name: 'Hero heading',
  });
  headingNode.lineHeight = { unit: 'PERCENT', value: 104 };
  await appendFill(copy, headingNode);

  const payoff =
    domain === 'hospitality'
      ? shortLine(theme.toneNotes[0] || 'Verrassend vertrouwd', 42)
      : shortLine(theme.toneNotes[0] || theme.visualNotes[0] || 'Heldere merkkeuzes', 42);
  const payoffNode = await createText({
    characters: payoff,
    font: await ensureFontStyle(theme.titleFont, 'Medium').catch(() => theme.titleFont),
    size: 22,
    color: ink(palette, palette.dark),
    name: 'Hero payoff',
  });
  await appendFill(copy, payoffNode);

  const body = shortBody(
    domain === 'hospitality'
      ? 'Franse elegantie, warme gastvrijheid en seizoensgebonden keuken.'
      : theme.summary || 'Een helder merk, consequent toegepast.',
    110,
  );
  const bodyNode = await createText({
    characters: body,
    font: theme.bodyFont,
    size: 16,
    color: ink(palette, palette.dark, true),
    name: 'Hero intro',
  });
  bodyNode.lineHeight = { unit: 'PERCENT', value: 140 };
  await appendFill(copy, bodyNode);

  const ctaRow = createAutoLayoutFrame({
    name: 'Hero CTA-rij',
    direction: 'HORIZONTAL',
    gap: 12,
    fill: null,
  });
  ctaRow.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Reserveer een tafel' : 'Ontdek meer',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      name: 'Hero CTA',
      textCandidates: palette.candidates,
      surfaceColor: palette.dark,
    }),
  );
  ctaRow.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Bekijk het menu' : 'Contact',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      outlined: true,
      name: 'Hero secondary CTA',
      textCandidates: palette.candidates,
      surfaceColor: palette.dark,
    }),
  );
  copy.appendChild(ctaRow);

  row.appendChild(image);
  row.appendChild(copy);
  hero.appendChild(row);
  return hero;
}

async function buildIntro(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const section = verticalSection('Merkintro', palette.surface, {
    top: SECTION_Y,
    bottom: SECTION_Y,
    gap: 16,
  });

  await appendFill(
    section,
    await createInterText({
      characters: domain === 'hospitality' ? 'HET HUIS' : 'INTRODUCTIE',
      style: 'Medium',
      size: 12,
      color: ink(palette, palette.surface, true),
      name: 'Intro eyebrow',
    }),
  );

  const heading = await createText({
    characters:
      domain === 'hospitality'
        ? 'Een bistro met karakter'
        : theme.brandName
          ? `Over ${theme.brandName}`
          : 'Over dit merk',
    font: theme.titleFont,
    size: 40,
    color: ink(palette, palette.surface),
    name: 'Intro heading',
  });
  await appendFill(section, heading);

  const body = await createText({
    characters: shortBody(
      domain === 'hospitality'
        ? 'Ambachtelijke keuken, warme sfeer en een gastvrijheid die blijft hangen — verfijnd, toegankelijk en herkenbaar.'
        : theme.summary ||
            theme.layoutNotes[0] ||
            'Korte introductie op basis van de huisstijl.',
      160,
    ),
    font: theme.bodyFont,
    size: 17,
    color: ink(palette, palette.surface, true),
    name: 'Intro tekst',
  });
  body.lineHeight = { unit: 'PERCENT', value: 140 };
  await appendFill(section, body);

  return section;
}

async function buildCards(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const section = verticalSection('Kaarten', palette.light, {
    top: SECTION_Y,
    bottom: SECTION_Y,
    gap: 28,
  });

  await appendFill(
    section,
    await createText({
      characters: domain === 'hospitality' ? 'Waarom gasten blijven' : 'Wat dit merk kenmerkt',
      font: theme.titleFont,
      size: 36,
      color: ink(palette, palette.light),
      name: 'Kaarten heading',
    }),
  );

  const row = horizontalRow('Kaarten rij', CONTENT_WIDTH, GAP);
  const items = domain === 'hospitality'
    ? [
        {
          title: 'Seizoensmenu',
          body: 'Dagelijks aangepast met lokale ingrediënten en Franse klassiekers.',
          fill: palette.surface,
        },
        {
          title: 'Vakmanschap',
          body: 'Ambachtelijke bereiding, aandacht voor textuur en smaakbalans.',
          fill: soften(palette.mid, 0.82),
        },
        {
          title: 'Gastvrijheid',
          body: 'Warme bediening en een sfeer waarin je langer wilt blijven.',
          fill: palette.surface,
        },
      ]
    : [
        {
          title: shortLine(theme.visualNotes[0] || 'Visuele stijl', 28),
          body: shortBody(theme.visualNotes[1] || theme.visualNotes[0] || 'Herkenbare merkbeelden.', 90),
          fill: palette.surface,
        },
        {
          title: shortLine(theme.toneNotes[0] || 'Tone of voice', 28),
          body: shortBody(theme.toneNotes[1] || theme.toneNotes[0] || 'Heldere, menselijke taal.', 90),
          fill: soften(palette.mid, 0.82),
        },
        {
          title: 'Merkervaring',
          body: shortBody(
            theme.layoutNotes[0] || 'Consequent toegepast in elke touchpoint.',
            90,
          ),
          fill: palette.surface,
        },
      ];

  const cardW = Math.floor((CONTENT_WIDTH - GAP * 2) / 3);
  for (const [index, item] of items.entries()) {
    row.appendChild(
      await buildBrandCard(theme, palette, {
        name: `Kaart ${index + 1}`,
        title: item.title,
        body: item.body,
        width: cardW,
        fill: item.fill,
      }),
    );
  }

  section.appendChild(row);
  return section;
}

async function buildBrandCard(
  theme: BrandTheme,
  palette: HomePalette,
  options: {
    name: string;
    title: string;
    body: string;
    width: number;
    fill: RgbColor;
  },
): Promise<FrameNode> {
  const card = createAutoLayoutFrame({
    name: options.name,
    direction: 'VERTICAL',
    width: options.width,
    gap: 14,
    padding: 28,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: options.fill,
    cornerRadius: 4,
  });

  const rule = createAutoLayoutFrame({
    name: 'Accent',
    direction: 'HORIZONTAL',
    width: 40,
    height: 3,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: palette.accent,
  });
  card.appendChild(rule);

  await appendFill(
    card,
    await createText({
      characters: options.title,
      font: await ensureFontStyle(theme.titleFont, 'Semi Bold'),
      size: 22,
      color: ink(palette, options.fill),
      name: 'Kaart titel',
    }),
  );

  const body = await createText({
    characters: options.body,
    font: theme.bodyFont,
    size: 14,
    color: ink(palette, options.fill, true),
    name: 'Kaart tekst',
  });
  body.lineHeight = { unit: 'PERCENT', value: 140 };
  await appendFill(card, body);

  return card;
}

async function buildQuoteBreak(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const section = verticalSection('Quote break', palette.dark, {
    top: 104,
    bottom: 104,
    gap: 24,
  });

  const inner = createAutoLayoutFrame({
    name: 'Quote inner',
    direction: 'VERTICAL',
    width: Math.floor(CONTENT_WIDTH * 0.72),
    gap: 20,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });

  const rule = createAutoLayoutFrame({
    name: 'Quote accent',
    direction: 'HORIZONTAL',
    width: 64,
    height: 3,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    fill: palette.accent,
  });
  inner.appendChild(rule);

  const quote = shortLine(
    domain === 'hospitality'
      ? theme.toneNotes[0] || 'Verrassend vertrouwd — elke avond opnieuw'
      : theme.toneNotes[0] ||
          theme.visualNotes[0] ||
          'Heldere merken maken betere keuzes',
    72,
  );
  const quoteNode = await createText({
    characters: `“${quote}”`,
    font: theme.titleFont,
    size: 44,
    color: ink(palette, palette.dark),
    name: 'Quote',
  });
  quoteNode.lineHeight = { unit: 'PERCENT', value: 118 };
  quoteNode.textAlignHorizontal = 'LEFT';
  await appendFill(inner, quoteNode);

  await appendFill(
    inner,
    await createInterText({
      characters: theme.brandName
        ? `${theme.brandName} · merkbelofte`
        : 'Merkbelofte',
      style: 'Medium',
      size: 13,
      color: ink(palette, palette.dark, true),
      name: 'Quote context',
    }),
  );

  section.appendChild(inner);
  return section;
}

async function buildAtmosphere(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const section = verticalSection('Sfeer', palette.surface, {
    top: SECTION_Y,
    bottom: SECTION_Y,
    gap: 28,
  });

  const row = horizontalRow('Sfeer rij', CONTENT_WIDTH, 40);
  row.counterAxisAlignItems = 'CENTER';

  const copyW = Math.floor(CONTENT_WIDTH * 0.4);
  const imageW = CONTENT_WIDTH - copyW - 40;

  const copy = createAutoLayoutFrame({
    name: 'Sfeer copy',
    direction: 'VERTICAL',
    width: copyW,
    gap: 16,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });

  await appendFill(
    copy,
    await createInterText({
      characters: domain === 'hospitality' ? 'ATMOSFEER' : 'BEELD',
      style: 'Medium',
      size: 12,
      color: ink(palette, palette.surface, true),
      name: 'Sfeer eyebrow',
    }),
  );

  await appendFill(
    copy,
    await createText({
      characters:
        domain === 'hospitality'
          ? 'Licht, hout en linnen'
          : shortLine(theme.layoutNotes[0] || 'Ruimte met focus', 36),
      font: theme.titleFont,
      size: 36,
      color: ink(palette, palette.surface),
      name: 'Sfeer heading',
    }),
  );

  const body = await createText({
    characters: shortBody(
      domain === 'hospitality'
        ? 'Een interieur dat rust geeft: warme materialen, zachte verlichting en aandacht voor detail.'
        : theme.imageNotes[0] ||
            theme.visualNotes[0] ||
            'Beeld dat de merktonaliteit draagt zonder ruis.',
      140,
    ),
    font: theme.bodyFont,
    size: 16,
    color: ink(palette, palette.surface, true),
    name: 'Sfeer body',
  });
  body.lineHeight = { unit: 'PERCENT', value: 140 };
  await appendFill(copy, body);

  row.appendChild(copy);
  row.appendChild(
    await createImagePlaceholder({
      width: imageW,
      height: 400,
      label:
        domain === 'hospitality'
          ? 'Interieur · kaarslicht · detail'
          : shortLine(theme.imageNotes[0] || 'Editorial beeld', 48),
      fill: palette.mid,
      textCandidates: palette.candidates,
    }),
  );

  section.appendChild(row);
  return section;
}

async function buildCta(
  theme: BrandTheme,
  palette: HomePalette,
  domain: Domain,
): Promise<FrameNode> {
  const fill = soften(palette.mid, 0.15);
  const section = verticalSection('CTA-sectie', fill, {
    top: 96,
    bottom: 96,
    gap: 20,
  });
  section.primaryAxisAlignItems = 'CENTER';
  section.counterAxisAlignItems = 'CENTER';

  const inner = createAutoLayoutFrame({
    name: 'CTA inner',
    direction: 'VERTICAL',
    width: Math.min(720, CONTENT_WIDTH),
    gap: 18,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    counterAlign: 'CENTER',
    fill: null,
  });

  const title = await createText({
    characters:
      domain === 'hospitality'
        ? 'Reserveer uw tafel'
        : theme.brandName
          ? `Werk samen met ${theme.brandName}`
          : 'Neem contact op',
    font: theme.titleFont,
    size: 40,
    color: ink(palette, fill),
    name: 'CTA heading',
  });
  title.textAlignHorizontal = 'CENTER';
  await appendFill(inner, title);

  const support = await createText({
    characters: shortBody(
      domain === 'hospitality'
        ? 'Kom langs voor een avond die rustig aanvoelt en lang nagaat.'
        : 'Laten we uw merk consequent en herkenbaar maken.',
      100,
    ),
    font: theme.bodyFont,
    size: 16,
    color: ink(palette, fill, true),
    name: 'CTA support',
  });
  support.textAlignHorizontal = 'CENTER';
  await appendFill(inner, support);

  const actions = createAutoLayoutFrame({
    name: 'CTA actions',
    direction: 'HORIZONTAL',
    gap: 12,
    primaryAlign: 'CENTER',
    fill: null,
  });
  actions.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Reserveer nu' : 'Plan een gesprek',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      name: 'CTA primary',
      textCandidates: palette.candidates,
      surfaceColor: fill,
    }),
  );
  actions.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Bel ons' : 'Stuur een bericht',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      outlined: true,
      name: 'CTA secondary',
      textCandidates: palette.candidates,
      surfaceColor: fill,
    }),
  );
  inner.appendChild(actions);

  section.appendChild(inner);
  return section;
}

async function buildFooter(
  theme: BrandTheme,
  palette: HomePalette,
  brandLabel: string,
  domain: Domain,
): Promise<FrameNode> {
  const footer = verticalSection('Footer', palette.dark, {
    top: 64,
    bottom: 40,
    gap: 40,
  });

  const top = horizontalRow('Footer top', CONTENT_WIDTH, 32);
  top.primaryAxisAlignItems = 'SPACE_BETWEEN';
  top.counterAxisAlignItems = 'MIN';

  const brandCol = createAutoLayoutFrame({
    name: 'Footer merk',
    direction: 'VERTICAL',
    width: 280,
    gap: 12,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFill(
    brandCol,
    await createText({
      characters: brandLabel,
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 22,
      color: ink(palette, palette.dark),
      name: 'Footer merknaam',
    }),
  );
  await appendFill(
    brandCol,
    await createText({
      characters: shortLine(
        domain === 'hospitality'
          ? theme.toneNotes[0] || 'Verrassend vertrouwd'
          : theme.toneNotes[0] || theme.visualNotes[0] || 'Merk met karakter',
        48,
      ),
      font: theme.bodyFont,
      size: 14,
      color: ink(palette, palette.dark, true),
      name: 'Footer payoff',
    }),
  );
  brandCol.appendChild(
    await createButton({
      label: domain === 'hospitality' ? 'Reserveer' : 'Contact',
      font: theme.titleFont,
      fill: palette.accentFill ?? palette.primaryFill,
      name: 'Footer CTA',
      textCandidates: palette.candidates,
      surfaceColor: palette.dark,
    }),
  );
  top.appendChild(brandCol);

  const navItems =
    domain === 'hospitality'
      ? ['Menu', 'Reserveren', 'Over ons', 'Contact']
      : ['Home', 'Over', 'Diensten', 'Contact'];
  top.appendChild(
    await footerColumn('Navigatie', navItems, palette),
  );
  top.appendChild(
    await footerColumn(
      'Contact',
      ['[E-mailadres toevoegen]', '[Adres toevoegen]'],
      palette,
    ),
  );
  top.appendChild(
    await footerColumn(
      'Openingstijden',
      ['[Openingstijden toevoegen]'],
      palette,
    ),
  );

  footer.appendChild(top);

  const bottom = horizontalRow('Footer bottom', CONTENT_WIDTH, 24);
  bottom.primaryAxisAlignItems = 'SPACE_BETWEEN';
  for (const item of ['Privacy', 'Voorwaarden', 'Cookies']) {
    bottom.appendChild(
      await createInterText({
        characters: item,
        style: 'Regular',
        size: 12,
        color: ink(palette, palette.dark, true),
        name: `Legal – ${item}`,
      }),
    );
  }
  footer.appendChild(bottom);

  return footer;
}

async function footerColumn(
  title: string,
  items: string[],
  palette: HomePalette,
): Promise<FrameNode> {
  const col = createAutoLayoutFrame({
    name: `Footer – ${title}`,
    direction: 'VERTICAL',
    width: 200,
    gap: 10,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    fill: null,
  });
  await appendFill(
    col,
    await createInterText({
      characters: title,
      style: 'Semi Bold',
      size: 13,
      color: ink(palette, palette.dark),
      name: 'Kolom titel',
    }),
  );
  for (const item of items) {
    await appendFill(
      col,
      await createInterText({
        characters: item,
        style: 'Regular',
        size: 13,
        color: ink(palette, palette.dark, true),
        name: `Link – ${item}`,
      }),
    );
  }
  return col;
}

// ——— Layout helpers (homepage-local) ———

function verticalSection(
  name: string,
  fill: RgbColor,
  padding: { top: number; bottom: number; gap: number },
): FrameNode {
  return createAutoLayoutFrame({
    name,
    direction: 'VERTICAL',
    width: PAGE_WIDTH,
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: padding.gap,
    padding: {
      top: padding.top,
      bottom: padding.bottom,
      left: PAD_X,
      right: PAD_X,
    },
    fill,
  });
}

function horizontalRow(name: string, width: number, gap: number): FrameNode {
  return createAutoLayoutFrame({
    name,
    direction: 'HORIZONTAL',
    width,
    gap,
    primaryAxis: 'FIXED',
    counterAxis: 'AUTO',
    fill: null,
  });
}

async function appendFill(parent: FrameNode, text: TextNode): Promise<void> {
  makeTextFillWidth(text);
  parent.appendChild(text);
  applyTextFillWidth(text);
}

function ink(
  palette: HomePalette,
  background: RgbColor,
  muted = false,
): RgbColor {
  const preferred = muted
    ? palette.candidates.find(
        (c) =>
          relativeLuminance(c) > 0.25 &&
          relativeLuminance(c) < 0.65 &&
          c !== background,
      ) ?? null
    : null;
  return getReadableTextColor(background, {
    preferred,
    candidates: palette.candidates,
    largeText: !muted,
  });
}

function shortLine(value: string, max: number): string {
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (trimmed.length <= max) return trimmed;
  const cut = trimmed.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

function shortBody(value: string, max: number): string {
  return shortLine(value, max);
}

function soften(color: RgbColor, amount: number): RgbColor {
  return {
    r: color.r + (1 - color.r) * amount,
    g: color.g + (1 - color.g) * amount,
    b: color.b + (1 - color.b) * amount,
  };
}
