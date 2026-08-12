import type { BrandAnalysisResult } from '../../../../shared/brand-analysis';
import type {
  HomepageConceptPlan,
  HomepageSection,
} from '../../../../shared/homepage-plan';
import {
  createAutoLayoutFrame,
  ensureFillWidth,
  ensurePrimaryFill,
} from '../helpers/auto-layout';
import { resolveBrandTheme, type BrandTheme } from '../helpers/brand-theme';
import { createButton, createImagePlaceholder } from '../helpers/button';
import { createInfoCard } from '../helpers/card';
import { STRUCTURAL, type RgbColor } from '../helpers/colors';
import { ensureFontStyle } from '../helpers/fonts';
import { shortImageLabel } from '../helpers/short-image-label';
import {
  createInterText,
  createText,
  makeTextFillWidth,
  applyTextFillWidth,
} from '../helpers/text';
import {
  resolveColorReference,
  resolveFillColor,
  resolveTextColor,
} from './color-refs';
import { computeCardWidths, PAGE_WIDTH, PAD_X } from './layout-math';
import {
  createLayoutDebugFrame,
  inspectHomepageLayout,
  logHomepagePlanJson,
} from './debug-layout';
import {
  beginHomepageRenderContext,
  cloneJson,
  endHomepageRenderContext,
} from './render-context';
import { validateHomepageLayout, markAsNonDesign } from './validate-layout';

const CARD_GAP = 24;

type SectionRhythm = {
  padY: number;
  gap: number;
  heroGap: number;
  heroImageWidth: number;
  heroImageHeight: number;
};

function resolveSectionRhythm(plan: HomepageConceptPlan): SectionRhythm {
  const spacing = plan.designDirection?.spacingApproach?.toLowerCase() ?? '';
  const layout = plan.designDirection?.layoutApproach?.toLowerCase() ?? '';
  const compact = /compact|dicht|tight|druk/.test(spacing);
  const airy =
    /ruim|airy|luxury|luxe|open|adem/.test(spacing) ||
    /asym|editorial|magazine/.test(layout);

  // Cap padY — avoid empty thousand-pixel bands, keep premium rhythm.
  if (compact) {
    return {
      padY: 56,
      gap: 20,
      heroGap: 40,
      heroImageWidth: 520,
      heroImageHeight: 420,
    };
  }
  if (airy) {
    return {
      padY: 80,
      gap: 32,
      heroGap: 64,
      heroImageWidth: 540,
      heroImageHeight: 480,
    };
  }
  return {
    padY: 72,
    gap: 28,
    heroGap: 56,
    heroImageWidth: 560,
    heroImageHeight: 460,
  };
}

export type BuiltAiHomepage = {
  frame: FrameNode;
  frameName: string;
  /** Layout dump — placed beside the design, never part of validation. */
  debugFrame?: FrameNode;
  /** Warnings / missing info — placed beside the design, not inside it. */
  notesFrame?: FrameNode;
};

export type BuildAiHomepageOptions = {
  /** Skip validation, debug, and notes — used for multi-page Website Concept builds. */
  lightweight?: boolean;
};

export async function buildAiHomepageFrame(
  plan: HomepageConceptPlan,
  analysis: BrandAnalysisResult,
  options?: BuildAiHomepageOptions,
): Promise<BuiltAiHomepage> {
  beginHomepageRenderContext();
  try {
    // Fresh JSON copies every run — never reuse mutated plan/analysis graphs.
    const planCopy = cloneJson(plan);
    const analysisCopy = cloneJson(analysis);
    logHomepagePlanJson(planCopy);

    const theme = await resolveBrandTheme(analysisCopy);
    const rhythm = resolveSectionRhythm(planCopy);
    const frameName =
      planCopy.conceptName.trim() ||
      (theme.brandName ? `${theme.brandName} – AI-homepage` : 'AI-homepageconcept');

    const root = createAutoLayoutFrame({
      name: frameName,
      direction: 'VERTICAL',
      width: PAGE_WIDTH,
      primaryAxis: 'AUTO',
      counterAxis: 'FIXED',
      gap: 0,
      fill: STRUCTURAL.pageBackground,
    });

    for (const section of planCopy.sections) {
      const sectionFrame = await buildSection(
        section,
        planCopy,
        analysisCopy,
        theme,
        rhythm,
      );
      root.appendChild(sectionFrame);
      // FILL only AFTER parenting to the fixed-width root (critical).
      ensureFillWidth(sectionFrame);
      finalizeNestedFills(sectionFrame);
    }

    const notes = options?.lightweight
      ? []
      : [
          ...planCopy.warnings.map((item) => item.trim()).filter(Boolean),
          ...planCopy.missingInformation.map((item) => item.trim()).filter(Boolean),
          ...theme.missingNotes,
        ];

    // Keep notes outside the design root — never a validation blocker.
    let notesFrame: FrameNode | undefined;
    if (!options?.lightweight && (notes.length > 0 || planCopy.conceptSummary.trim())) {
      notesFrame = await buildInternalNotes(notes, planCopy.conceptSummary);
    }

    root.primaryAxisSizingMode = 'AUTO';
    root.counterAxisSizingMode = 'FIXED';
    if (root.width !== PAGE_WIDTH) {
      root.resize(PAGE_WIDTH, Math.max(root.height, 1));
    }

    if (!options?.lightweight) {
      validateHomepageLayout(root);
      const report = inspectHomepageLayout(root);
      const debugFrame = await createLayoutDebugFrame(report, root);
      markAsNonDesign(debugFrame);
      return { frame: root, frameName, debugFrame, notesFrame };
    }

    return { frame: root, frameName, notesFrame };
  } finally {
    endHomepageRenderContext();
  }
}

/**
 * After a section is parented to the 1440 root, re-assert nested FILL widths.
 * Setting FILL while the section was still HUG-width caused letter-column collapse.
 */
function finalizeNestedFills(section: FrameNode): void {
  for (const child of section.children) {
    if (child.type === 'TEXT') {
      applyTextFillWidth(child);
      continue;
    }
    if (child.type !== 'FRAME') continue;

    const frame = child as FrameNode;
    if (section.layoutMode === 'VERTICAL') {
      ensureFillWidth(frame);
    } else if (section.layoutMode === 'HORIZONTAL' && frame.layoutGrow > 0) {
      ensurePrimaryFill(frame);
    }

    for (const grand of frame.children) {
      if (grand.type === 'TEXT') {
        applyTextFillWidth(grand);
        continue;
      }
      if (grand.type !== 'FRAME') continue;
      const grandFrame = grand as FrameNode;

      // Horizontal grids: keep fixed card widths; only FILL the row itself.
      if (frame.layoutMode === 'HORIZONTAL') {
        const isCard =
          /kaart|card|intro item/i.test(grandFrame.name) &&
          grandFrame.layoutGrow <= 0;
        if (!isCard && grandFrame.layoutGrow > 0) {
          ensurePrimaryFill(grandFrame);
        }
        for (const text of grandFrame.children) {
          if (text.type === 'TEXT') applyTextFillWidth(text);
        }
        continue;
      }

      if (frame.layoutMode === 'VERTICAL') {
        ensureFillWidth(grandFrame);
        for (const text of grandFrame.children) {
          if (text.type === 'TEXT') applyTextFillWidth(text);
        }
      }
    }
  }
}

async function buildSection(
  section: HomepageSection,
  plan: HomepageConceptPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  switch (section.type) {
    case 'header':
      return buildHeaderSection(section, plan, analysis, theme);
    case 'hero':
      return buildHeroSection(section, analysis, theme, rhythm);
    case 'intro':
      return buildIntroSection(section, analysis, theme, rhythm);
    case 'cards':
      return buildCardsSection(section, analysis, theme, rhythm);
    case 'content':
      return buildContentSection(section, analysis, theme, rhythm);
    case 'cta':
      return buildCtaSection(section, analysis, theme, rhythm);
    case 'footer':
      return buildFooterSection(section, plan, analysis, theme);
    case 'testimonials':
      return buildTestimonialsSection(section, analysis, theme, rhythm);
    case 'stats':
      return buildStatsSection(section, analysis, theme, rhythm);
    case 'gallery':
      return buildGallerySection(section, analysis, theme, rhythm);
    case 'timeline':
      return buildTimelineSection(section, analysis, theme, rhythm);
    default:
      return buildIntroSection(section, analysis, theme, rhythm);
  }
}

async function buildHeaderSection(
  section: HomepageSection,
  plan: HomepageConceptPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );

  const header = createAutoLayoutFrame({
    name: sectionName(section, 'Header'),
    direction: 'HORIZONTAL',
    stretch: true,
    primaryAlign: 'SPACE_BETWEEN',
    counterAlign: 'CENTER',
    padding: { top: 24, bottom: 24, left: PAD_X, right: PAD_X },
    gap: 24,
    fill: background,
  });

  const brandLabel =
    section.heading.trim() ||
    theme.brandName ||
    'Logo-placeholder';
  header.appendChild(
    await createText({
      characters: brandLabel,
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 22,
      color: textColor,
      name: 'Header merk',
    }),
  );

  const nav = createAutoLayoutFrame({
    name: 'Navigatie',
    direction: 'HORIZONTAL',
    gap: 24,
    counterAlign: 'CENTER',
    fill: null,
  });

  const navItems =
    plan.navigation.length > 0
      ? plan.navigation
      : [{ label: 'Home' }, { label: 'Over' }, { label: 'Contact' }];

  for (const item of navItems.slice(0, 6)) {
    if (!item.label.trim()) continue;
    nav.appendChild(
      await createText({
        characters: item.label.trim(),
        font: await ensureFontStyle(theme.bodyFont, 'Medium'),
        size: 14,
        color: textColor,
        name: `Nav – ${item.label.trim()}`,
      }),
    );
  }
  header.appendChild(nav);

  if (section.primaryCta?.label?.trim()) {
    header.appendChild(
      await createButton({
        label: section.primaryCta.label.trim(),
        font: theme.titleFont,
        fill: resolveColorReference(section.backgroundColorReference, analysis)
          ? theme.accent ?? theme.primary
          : theme.primary,
        name: 'Header CTA',
      }),
    );
  }

  // Header fills page width after it is parented by the caller.
  return header;
}

async function buildHeroSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const variant = normalizeHeroVariant(section.layoutVariant);
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    theme.primary ? soften(theme.primary.rgb, 0.9) : STRUCTURAL.surface,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );

  if (variant === 'centered') {
    const hero = createSectionShell(section, background, 'VERTICAL', rhythm, {
      counterAlign: 'CENTER',
      primaryAlign: 'CENTER',
      gap: rhythm.gap + 8,
    });
    await appendEyebrowHeadingBody(hero, section, theme, textColor, true);
    await appendCtas(hero, section, theme, analysis, 'CENTER');
    if (section.imageBrief.trim()) {
      hero.appendChild(
        await createBrandImagePlaceholder({
          width: Math.min(640, rhythm.heroImageWidth + 80),
          height: Math.min(360, rhythm.heroImageHeight - 40),
          label: shortImageLabel(section.imageBrief, 'website'),
          theme,
          textColor,
        }),
      );
    }
    return hero;
  }

  if (variant === 'full-bleed-image' || variant === 'text-over-image') {
    const hero = createSectionShell(section, background, 'VERTICAL', rhythm, {
      counterAlign: variant === 'text-over-image' ? 'CENTER' : 'MIN',
      primaryAlign: variant === 'text-over-image' ? 'CENTER' : 'MIN',
      gap: rhythm.gap,
    });
    if (variant === 'full-bleed-image' && section.imageBrief.trim()) {
      const media = await createBrandImagePlaceholder({
        width: PAGE_WIDTH - PAD_X * 2,
        height: Math.min(420, rhythm.heroImageHeight),
        label: shortImageLabel(section.imageBrief, 'website'),
        theme,
        textColor,
      });
      media.cornerRadius = 0;
      hero.appendChild(media);
    }
    await appendEyebrowHeadingBody(
      hero,
      section,
      theme,
      textColor,
      variant === 'text-over-image',
    );
    await appendCtas(
      hero,
      section,
      theme,
      analysis,
      variant === 'text-over-image' ? 'CENTER' : 'MIN',
    );
    if (variant === 'text-over-image' && section.imageBrief.trim()) {
      const media = await createBrandImagePlaceholder({
        width: Math.min(900, PAGE_WIDTH - PAD_X * 2),
        height: 280,
        label: shortImageLabel(section.imageBrief, 'website'),
        theme,
        textColor,
      });
      media.cornerRadius = 0;
      hero.appendChild(media);
    }
    return hero;
  }

  const hero = createSectionShell(section, background, 'HORIZONTAL', rhythm, {
    counterAlign: 'CENTER',
    gap: rhythm.heroGap,
  });

  const copy = createAutoLayoutFrame({
    name: 'Hero copy',
    direction: 'VERTICAL',
    gap: 28,
    fill: null,
    grow: 1,
  });
  await appendEyebrowHeadingBody(copy, section, theme, textColor, false);
  await appendCtas(copy, section, theme, analysis, 'MIN');

  const media = section.imageBrief.trim()
    ? await createBrandImagePlaceholder({
        width: rhythm.heroImageWidth,
        height: rhythm.heroImageHeight,
        label: shortImageLabel(section.imageBrief, 'website'),
        theme,
        textColor,
      })
    : null;
  if (media) {
    media.cornerRadius = 0;
  }

  if (variant === 'image-left-text-right' && media) {
    hero.appendChild(media);
    hero.appendChild(copy);
  } else {
    hero.appendChild(copy);
    if (media) hero.appendChild(media);
  }
  // Horizontal parent: fill width share via grow, not STRETCH (STRETCH = height).
  ensurePrimaryFill(copy);

  return hero;
}

async function buildIntroSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);

  if (section.items.length > 0) {
    const items = section.items.slice(0, 3);
    const widths = computeCardWidths(items.length, { gap: CARD_GAP });
    const row = createAutoLayoutFrame({
      name: 'Intro items',
      direction: 'HORIZONTAL',
      gap: CARD_GAP,
      fill: null,
    });
    for (const [index, item] of items.entries()) {
      const card = await createInfoCard({
        title: item.title.trim() || `Punt ${index + 1}`,
        body: item.text.trim() || 'Korte concepttekst',
        titleFont: theme.titleFont,
        name: `Intro item ${index + 1}`,
        width: widths[index],
      });
      row.appendChild(card);
    }
    sectionFrame.appendChild(row);
    // Row gets FILL only after section is parented to the 1440 root.
  }

  return sectionFrame;
}

async function buildCardsSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const variant = normalizeCardsVariant(section.layoutVariant);
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);

  const items = section.items.length > 0
    ? section.items.slice(0, 4)
    : [
        { title: 'Voordeel', text: 'Korte concepttekst' },
        { title: 'Voordeel', text: 'Korte concepttekst' },
        { title: 'Voordeel', text: 'Korte concepttekst' },
      ];

  if (variant === 'horizontal-list') {
    const list = createAutoLayoutFrame({
      name: 'Kaartenlijst',
      direction: 'VERTICAL',
      gap: 16,
      fill: null,
    });
    for (const [index, item] of items.entries()) {
      const card = await createInfoCard({
        title: item.title.trim() || `Item ${index + 1}`,
        body: item.text.trim() || 'Korte concepttekst',
        titleFont: theme.titleFont,
        name: `Kaart ${index + 1}`,
        width: PAGE_WIDTH - PAD_X * 2,
      });
      list.appendChild(card);
    }
    sectionFrame.appendChild(list);
    return sectionFrame;
  }

  if (variant === 'alternating') {
    const list = createAutoLayoutFrame({
      name: 'Alternerende kaarten',
      direction: 'VERTICAL',
      gap: 20,
      fill: null,
    });
    for (const [index, item] of items.entries()) {
      const row = createAutoLayoutFrame({
        name: `Rij ${index + 1}`,
        direction: 'HORIZONTAL',
        gap: 24,
        fill: null,
        counterAlign: 'CENTER',
      });
      const card = await createInfoCard({
        title: item.title.trim() || `Item ${index + 1}`,
        body: item.text.trim() || 'Korte concepttekst',
        titleFont: theme.titleFont,
        name: `Kaart ${index + 1}`,
        width: Math.round((PAGE_WIDTH - PAD_X * 2) * 0.55),
      });
      const media = await createBrandImagePlaceholder({
        width: Math.round((PAGE_WIDTH - PAD_X * 2) * 0.4),
        height: 160,
        label: shortImageLabel(item.title || section.imageBrief, 'website'),
        theme,
        textColor,
      });
      if (index % 2 === 0) {
        row.appendChild(card);
        row.appendChild(media);
      } else {
        row.appendChild(media);
        row.appendChild(card);
      }
      list.appendChild(row);
    }
    sectionFrame.appendChild(list);
    return sectionFrame;
  }

  if (variant === 'masonry') {
    const grid = createAutoLayoutFrame({
      name: 'Masonry',
      direction: 'HORIZONTAL',
      gap: CARD_GAP,
      fill: null,
    });
    const left = createAutoLayoutFrame({
      name: 'Kolom L',
      direction: 'VERTICAL',
      gap: 16,
      fill: null,
      grow: 1,
    });
    const right = createAutoLayoutFrame({
      name: 'Kolom R',
      direction: 'VERTICAL',
      gap: 16,
      fill: null,
      grow: 1,
    });
    const colWidth = Math.round((PAGE_WIDTH - PAD_X * 2 - CARD_GAP) / 2);
    for (const [index, item] of items.entries()) {
      const card = await createInfoCard({
        title: item.title.trim() || `Item ${index + 1}`,
        body: item.text.trim() || 'Korte concepttekst',
        titleFont: theme.titleFont,
        name: `Kaart ${index + 1}`,
        width: colWidth,
      });
      (index % 2 === 0 ? left : right).appendChild(card);
    }
    grid.appendChild(left);
    grid.appendChild(right);
    sectionFrame.appendChild(grid);
    return sectionFrame;
  }

  const rowItems =
    variant === 'featured-first' ? items.slice(0, 3) : items.slice(0, 3);
  const widths = computeCardWidths(rowItems.length, {
    gap: CARD_GAP,
    featuredFirst: variant === 'featured-first',
  });
  const row = createAutoLayoutFrame({
    name: 'Kaartenrij',
    direction: 'HORIZONTAL',
    gap: CARD_GAP,
    fill: null,
  });

  for (const [index, item] of rowItems.entries()) {
    const card = await createInfoCard({
      title: item.title.trim() || (index === 0 && variant === 'featured-first' ? 'Uitgelicht' : `Item ${index + 1}`),
      body: item.text.trim() || 'Korte concepttekst',
      titleFont: theme.titleFont,
      name:
        index === 0 && variant === 'featured-first'
          ? 'Uitgelichte kaart'
          : `Kaart ${index + 1}`,
      width: widths[index],
    });
    row.appendChild(card);
  }

  sectionFrame.appendChild(row);
  return sectionFrame;
}

async function buildContentSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const variant = normalizeContentVariant(section.layoutVariant);
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );

  if (variant === 'text-only') {
    const sectionFrame = createSectionShell(
      section,
      background,
      'VERTICAL',
      rhythm,
    );
    await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);
    await appendCtas(sectionFrame, section, theme, analysis, 'MIN');
    return sectionFrame;
  }

  if (variant === 'full-width-image') {
    const sectionFrame = createSectionShell(
      section,
      background,
      'VERTICAL',
      rhythm,
    );
    await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);
    const media = await createBrandImagePlaceholder({
      width: PAGE_WIDTH - PAD_X * 2,
      height: 280,
      label: shortImageLabel(section.imageBrief, 'website'),
      theme,
      textColor,
    });
    media.cornerRadius = 0;
    sectionFrame.appendChild(media);
    await appendCtas(sectionFrame, section, theme, analysis, 'MIN');
    return sectionFrame;
  }

  const sectionFrame = createSectionShell(
    section,
    background,
    'HORIZONTAL',
    rhythm,
    {
      counterAlign: 'CENTER',
      gap: rhythm.heroGap - 8,
    },
  );

  const copy = createAutoLayoutFrame({
    name: 'Content copy',
    direction: 'VERTICAL',
    gap: 16,
    fill: null,
    grow: 1,
  });
  await appendEyebrowHeadingBody(copy, section, theme, textColor, false);
  await appendCtas(copy, section, theme, analysis, 'MIN');

  const mediaWidth = variant === 'split-asymmetric' ? 360 : 420;
  const mediaHeight = variant === 'split-asymmetric' ? 420 : 280;
  const media = await createBrandImagePlaceholder({
    width: mediaWidth,
    height: mediaHeight,
    label: shortImageLabel(section.imageBrief, 'website'),
    theme,
    textColor,
  });

  if (variant === 'image-text') {
    sectionFrame.appendChild(media);
    sectionFrame.appendChild(copy);
  } else {
    sectionFrame.appendChild(copy);
    sectionFrame.appendChild(media);
  }
  ensurePrimaryFill(copy);

  return sectionFrame;
}

async function buildCtaSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    theme.primary?.rgb ?? STRUCTURAL.surface,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
    {
      counterAlign: 'CENTER',
      primaryAlign: 'CENTER',
      gap: rhythm.gap,
    },
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, true);
  await appendCtas(sectionFrame, section, theme, analysis, 'CENTER', true);
  return sectionFrame;
}

async function buildTestimonialsSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);
  const items =
    section.items.length > 0
      ? section.items.slice(0, 3)
      : [{ title: 'Gast', text: section.body.trim() || 'Korte quote' }];
  const row = createAutoLayoutFrame({
    name: 'Testimonials',
    direction: 'HORIZONTAL',
    gap: CARD_GAP,
    fill: null,
  });
  const widths = computeCardWidths(items.length, { gap: CARD_GAP });
  for (const [index, item] of items.entries()) {
    const card = await createInfoCard({
      title: item.title.trim() || `Quote ${index + 1}`,
      body: item.text.trim() || 'Korte ervaring.',
      titleFont: theme.titleFont,
      name: `Testimonial ${index + 1}`,
      width: widths[index],
    });
    row.appendChild(card);
  }
  sectionFrame.appendChild(row);
  return sectionFrame;
}

async function buildStatsSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    theme.primary ? soften(theme.primary.rgb, 0.88) : STRUCTURAL.surface,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
    { counterAlign: 'CENTER' },
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, true);
  const items =
    section.items.length > 0
      ? section.items.slice(0, 4)
      : [
          { title: '01', text: 'Punt' },
          { title: '02', text: 'Punt' },
          { title: '03', text: 'Punt' },
        ];
  const row = createAutoLayoutFrame({
    name: 'Stats',
    direction: 'HORIZONTAL',
    gap: 32,
    fill: null,
    primaryAlign: 'CENTER',
  });
  for (const item of items) {
    const cell = createAutoLayoutFrame({
      name: 'Stat',
      direction: 'VERTICAL',
      gap: 8,
      fill: null,
      counterAlign: 'CENTER',
    });
    cell.appendChild(
      await createText({
        characters: item.title.trim() || '—',
        font: theme.titleFont,
        size: 48,
        color: textColor,
        name: 'Stat waarde',
      }),
    );
    cell.appendChild(
      await createText({
        characters: item.text.trim() || 'Label',
        font: theme.bodyFont,
        size: 16,
        color: textColor,
        name: 'Stat label',
      }),
    );
    row.appendChild(cell);
  }
  sectionFrame.appendChild(row);
  return sectionFrame;
}

async function buildGallerySection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const variant = section.layoutVariant.trim().toLowerCase();
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);

  if (variant === 'full-width') {
    const media = await createBrandImagePlaceholder({
      width: PAGE_WIDTH - PAD_X * 2,
      height: 320,
      label: shortImageLabel(section.imageBrief || section.heading, 'website'),
      theme,
      textColor,
    });
    media.cornerRadius = 0;
    sectionFrame.appendChild(media);
    return sectionFrame;
  }

  const count = variant === 'collage' ? 4 : 3;
  const labels =
    section.items.length > 0
      ? section.items.slice(0, count).map((item) => item.title)
      : Array.from({ length: count }, (_, i) => `Beeld ${i + 1}`);
  const gap = 16;
  const widths = computeCardWidths(labels.length, { gap });
  const row = createAutoLayoutFrame({
    name: 'Gallery',
    direction: 'HORIZONTAL',
    gap,
    fill: null,
  });
  for (const [index, label] of labels.entries()) {
    const height = variant === 'collage' && index % 2 === 1 ? 280 : 220;
    row.appendChild(
      await createBrandImagePlaceholder({
        width: widths[index],
        height,
        label: shortImageLabel(label || section.imageBrief, 'website'),
        theme,
        textColor,
      }),
    );
  }
  sectionFrame.appendChild(row);
  return sectionFrame;
}

async function buildTimelineSection(
  section: HomepageSection,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
  rhythm: SectionRhythm,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.pageBackground,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );
  const sectionFrame = createSectionShell(
    section,
    background,
    'VERTICAL',
    rhythm,
  );
  await appendEyebrowHeadingBody(sectionFrame, section, theme, textColor, false);
  const items =
    section.items.length > 0
      ? section.items.slice(0, 4)
      : [
          { title: 'Stap 1', text: 'Korte toelichting' },
          { title: 'Stap 2', text: 'Korte toelichting' },
          { title: 'Stap 3', text: 'Korte toelichting' },
        ];
  const list = createAutoLayoutFrame({
    name: 'Timeline',
    direction: 'VERTICAL',
    gap: 16,
    fill: null,
  });
  for (const [index, item] of items.entries()) {
    const row = createAutoLayoutFrame({
      name: `Moment ${index + 1}`,
      direction: 'HORIZONTAL',
      gap: 20,
      fill: null,
      counterAlign: 'MIN',
    });
    const marker = createAutoLayoutFrame({
      name: 'Marker',
      direction: 'VERTICAL',
      width: 48,
      height: 48,
      fill: theme.accent?.rgb ?? theme.primary?.rgb ?? STRUCTURAL.border,
      primaryAxis: 'FIXED',
      counterAxis: 'FIXED',
      primaryAlign: 'CENTER',
      counterAlign: 'CENTER',
      cornerRadius: 24,
    });
    marker.appendChild(
      await createText({
        characters: String(index + 1).padStart(2, '0'),
        font: await ensureFontStyle(theme.titleFont, 'Bold'),
        size: 14,
        color: STRUCTURAL.pageBackground,
        name: 'Nr',
      }),
    );
    const copy = createAutoLayoutFrame({
      name: 'Moment copy',
      direction: 'VERTICAL',
      gap: 6,
      fill: null,
      grow: 1,
    });
    copy.appendChild(
      await createText({
        characters: item.title.trim() || `Moment ${index + 1}`,
        font: theme.titleFont,
        size: 22,
        color: textColor,
        name: 'Titel',
      }),
    );
    if (item.text.trim()) {
      copy.appendChild(
        await createText({
          characters: item.text.trim(),
          font: theme.bodyFont,
          size: 16,
          color: textColor,
          name: 'Tekst',
        }),
      );
    }
    row.appendChild(marker);
    row.appendChild(copy);
    ensurePrimaryFill(copy);
    list.appendChild(row);
  }
  sectionFrame.appendChild(list);
  return sectionFrame;
}

async function createBrandImagePlaceholder(options: {
  width: number;
  height: number;
  label: string;
  theme: BrandTheme;
  textColor: RgbColor;
}): Promise<FrameNode> {
  const fill = options.theme.primary
    ? soften(options.theme.primary.rgb, 0.55)
    : options.theme.accent
      ? soften(options.theme.accent.rgb, 0.6)
      : STRUCTURAL.surface;
  const node = await createImagePlaceholder({
    width: options.width,
    height: options.height,
    label: options.label,
    fill,
    textCandidates: [options.textColor, STRUCTURAL.pageBackground],
  });
  node.strokes = [];
  return node;
}

async function buildFooterSection(
  section: HomepageSection,
  plan: HomepageConceptPlan,
  analysis: BrandAnalysisResult,
  theme: BrandTheme,
): Promise<FrameNode> {
  const background = resolveFillColor(
    section.backgroundColorReference,
    analysis,
    STRUCTURAL.text,
  );
  const textColor = resolveTextColor(
    section.textColorReference,
    analysis,
    background,
  );

  const footer = createAutoLayoutFrame({
    name: sectionName(section, 'Footer'),
    direction: 'VERTICAL',
    stretch: true,
    gap: 28,
    padding: { top: 56, bottom: 56, left: PAD_X, right: PAD_X },
    fill: background,
  });

  const top = createAutoLayoutFrame({
    name: 'Footer top',
    direction: 'HORIZONTAL',
    stretch: true,
    primaryAlign: 'SPACE_BETWEEN',
    gap: 32,
    fill: null,
  });

  top.appendChild(
    await createText({
      characters: section.heading.trim() || theme.brandName || 'Merknaam',
      font: await ensureFontStyle(theme.titleFont, 'Bold'),
      size: 20,
      color: textColor,
      name: 'Footer merk',
    }),
  );

  const links = createAutoLayoutFrame({
    name: 'Footer links',
    direction: 'HORIZONTAL',
    gap: 40,
    fill: null,
  });

  const linkLabels =
    plan.navigation.length > 0
      ? plan.navigation.map((item) => item.label.trim()).filter(Boolean)
      : ['Home', 'Over', 'Contact'];

  const col = createAutoLayoutFrame({
    name: 'Linkgroep',
    direction: 'VERTICAL',
    gap: 8,
    fill: null,
  });
  for (const label of linkLabels.slice(0, 5)) {
    col.appendChild(
      await createText({
        characters: label,
        font: theme.bodyFont,
        size: 13,
        color: textColor,
        name: `Footer link – ${label}`,
      }),
    );
  }
  links.appendChild(col);
  top.appendChild(links);
  footer.appendChild(top);
  ensureFillWidth(top);

  if (section.body.trim()) {
    const footerBody = await createText({
      characters: section.body.trim(),
      font: theme.bodyFont,
      size: 13,
      color: textColor,
      name: 'Footer tekst',
    });
    makeTextFillWidth(footerBody);
    footer.appendChild(footerBody);
    applyTextFillWidth(footerBody);
  } else {
    const placeholder = await createInterText({
      characters: 'Contactplaceholder',
      style: 'Regular',
      size: 13,
      color: textColor,
      name: 'Contactplaceholder',
    });
    makeTextFillWidth(placeholder);
    footer.appendChild(placeholder);
    applyTextFillWidth(placeholder);
  }

  return footer;
}

async function buildInternalNotes(
  notes: string[],
  conceptSummary: string,
): Promise<FrameNode> {
  const block = createAutoLayoutFrame({
    name: 'Interne notities (niet-design)',
    direction: 'VERTICAL',
    width: 420,
    // Height HUG via primary AUTO; width FIXED for a readable side panel.
    primaryAxis: 'AUTO',
    counterAxis: 'FIXED',
    gap: 10,
    padding: { top: 24, bottom: 24, left: 20, right: 20 },
    fill: STRUCTURAL.surface,
  });
  markAsNonDesign(block);

  const title = await createInterText({
    characters: 'Interne notities — geen onderdeel van het ontwerp',
    style: 'Semi Bold',
    size: 12,
    color: STRUCTURAL.mutedText,
    name: 'Notities titel',
  });
  makeTextFillWidth(title);
  block.appendChild(title);
  applyTextFillWidth(title);

  if (conceptSummary.trim()) {
    const summary = await createInterText({
      characters: `Concept: ${conceptSummary.trim()}`,
      style: 'Regular',
      size: 12,
      color: STRUCTURAL.mutedText,
      name: 'Concept summary',
    });
    makeTextFillWidth(summary);
    block.appendChild(summary);
    applyTextFillWidth(summary);
  }

  for (const note of unique(notes).slice(0, 12)) {
    const item = await createInterText({
      characters: `• ${note}`,
      style: 'Regular',
      size: 11,
      color: STRUCTURAL.mutedText,
      name: 'Notitie',
    });
    makeTextFillWidth(item);
    block.appendChild(item);
    applyTextFillWidth(item);
  }

  // Re-assert hug height after content is in place.
  block.primaryAxisSizingMode = 'AUTO';
  block.counterAxisSizingMode = 'FIXED';

  return block;
}

function createSectionShell(
  section: HomepageSection,
  background: RgbColor,
  direction: 'HORIZONTAL' | 'VERTICAL',
  rhythm: SectionRhythm,
  options?: {
    counterAlign?: 'MIN' | 'CENTER' | 'MAX';
    primaryAlign?: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
    gap?: number;
  },
): FrameNode {
  return createAutoLayoutFrame({
    name: sectionName(section, section.type),
    direction,
    stretch: true,
    gap: options?.gap ?? rhythm.gap,
    padding: {
      top: rhythm.padY,
      bottom: rhythm.padY,
      left: PAD_X,
      right: PAD_X,
    },
    fill: background,
    counterAlign: options?.counterAlign,
    primaryAlign: options?.primaryAlign,
  });
}

async function appendEyebrowHeadingBody(
  parent: FrameNode,
  section: HomepageSection,
  theme: BrandTheme,
  textColor: RgbColor,
  centered: boolean,
): Promise<void> {
  if (section.eyebrow.trim()) {
    const eyebrow = await createText({
      characters: section.eyebrow.trim().toUpperCase(),
      font: await ensureFontStyle(theme.bodyFont, 'Medium'),
      size: 12,
      color: textColor,
      name: 'Eyebrow',
    });
    eyebrow.letterSpacing = { unit: 'PIXELS', value: 1.4 };
    if (centered) eyebrow.textAlignHorizontal = 'CENTER';
    makeTextFillWidth(eyebrow);
    parent.appendChild(eyebrow);
    applyTextFillWidth(eyebrow);
  }

  if (section.heading.trim()) {
    const heading = await createText({
      characters: section.heading.trim(),
      font: theme.titleFont,
      size: section.type === 'hero' ? 84 : section.type === 'cta' ? 44 : 36,
      color: textColor,
      name: 'Heading',
    });
    heading.lineHeight = {
      unit: 'PERCENT',
      value: section.type === 'hero' ? 106 : 112,
    };
    if (centered) heading.textAlignHorizontal = 'CENTER';
    makeTextFillWidth(heading);
    parent.appendChild(heading);
    applyTextFillWidth(heading);
  }

  if (section.body.trim()) {
    const body = await createText({
      characters: section.body.trim(),
      font: theme.bodyFont,
      size: 17,
      color: textColor,
      name: 'Body',
    });
    body.lineHeight = { unit: 'PERCENT', value: 148 };
    if (centered) body.textAlignHorizontal = 'CENTER';
    makeTextFillWidth(body);
    parent.appendChild(body);
    applyTextFillWidth(body);
  }
}

async function appendCtas(
  parent: FrameNode,
  section: HomepageSection,
  theme: BrandTheme,
  analysis: BrandAnalysisResult,
  align: 'MIN' | 'CENTER',
  invertOnBrand = false,
): Promise<void> {
  const primaryLabel = section.primaryCta?.label?.trim() ?? '';
  const secondaryLabel = section.secondaryCta?.label?.trim() ?? '';
  if (!primaryLabel && !secondaryLabel) {
    return;
  }

  const row = createAutoLayoutFrame({
    name: 'CTA-rij',
    direction: 'HORIZONTAL',
    gap: 12,
    primaryAlign: align,
    counterAlign: 'CENTER',
    fill: null,
  });

  if (primaryLabel) {
    if (invertOnBrand && theme.primary && !theme.accent) {
      const button = await createButton({
        label: primaryLabel,
        font: theme.titleFont,
        fill: null,
        outlined: true,
        name: 'Primary CTA',
      });
      const onBrand = resolveFillColor(
        section.backgroundColorReference,
        analysis,
        theme.primary.rgb,
      );
      const labelColor = resolveTextColor('', analysis, onBrand);
      button.strokes = [{ type: 'SOLID', color: labelColor }];
      const label = button.findOne((node) => node.type === 'TEXT');
      if (label && label.type === 'TEXT') {
        label.fills = [{ type: 'SOLID', color: labelColor }];
      }
      row.appendChild(button);
    } else {
      row.appendChild(
        await createButton({
          label: primaryLabel,
          font: theme.titleFont,
          fill: theme.accent ?? theme.primary,
          name: 'Primary CTA',
        }),
      );
    }
  }

  if (secondaryLabel) {
    row.appendChild(
      await createButton({
        label: secondaryLabel,
        font: theme.titleFont,
        fill: null,
        outlined: true,
        name: 'Secondary CTA',
      }),
    );
  }

  parent.appendChild(row);
}

function sectionName(section: HomepageSection, fallback: string): string {
  const id = section.id.trim();
  const type = section.type || fallback;
  return id ? `Section – ${type} – ${id}` : `Section – ${type}`;
}

function normalizeHeroVariant(
  value: string,
):
  | 'text-left-image-right'
  | 'centered'
  | 'image-left-text-right'
  | 'full-bleed-image'
  | 'text-over-image' {
  const v = value.trim().toLowerCase();
  if (v === 'centered') return 'centered';
  if (v === 'image-left-text-right') return 'image-left-text-right';
  if (v === 'full-bleed-image' || v === 'full-width-image') return 'full-bleed-image';
  if (v === 'text-over-image' || v === 'overlay') return 'text-over-image';
  return 'text-left-image-right';
}

function normalizeCardsVariant(
  value: string,
):
  | 'three-columns'
  | 'horizontal-list'
  | 'featured-first'
  | 'masonry'
  | 'alternating' {
  const v = value.trim().toLowerCase();
  if (v === 'horizontal-list') return 'horizontal-list';
  if (v === 'featured-first') return 'featured-first';
  if (v === 'masonry') return 'masonry';
  if (v === 'alternating') return 'alternating';
  return 'three-columns';
}

function normalizeContentVariant(
  value: string,
):
  | 'text-only'
  | 'text-image'
  | 'image-text'
  | 'full-width-image'
  | 'split-asymmetric' {
  const v = value.trim().toLowerCase();
  if (v === 'text-image') return 'text-image';
  if (v === 'image-text') return 'image-text';
  if (v === 'full-width-image' || v === 'full-bleed-image') {
    return 'full-width-image';
  }
  if (v === 'split-asymmetric' || v === 'asymmetric') return 'split-asymmetric';
  return 'text-only';
}

function soften(color: RgbColor, amount: number): RgbColor {
  return {
    r: color.r + (1 - color.r) * amount,
    g: color.g + (1 - color.g) * amount,
    b: color.b + (1 - color.b) * amount,
  };
}

function unique(items: string[]): string[] {
  return [...new Set(items)];
}
