import {
  getReadableTextColor,
  STRUCTURAL,
  type RgbColor,
  type UsableBrandColor,
} from './colors';
import { createAutoLayoutFrame } from './auto-layout';
import { ensureFontStyle, type ResolvedFont } from './fonts';
import { createText } from './text';
import { normalizeGeneratedText } from './text-normalize';

export async function createButton(options: {
  label: string;
  font: ResolvedFont;
  fill: UsableBrandColor | null;
  name?: string;
  outlined?: boolean;
  /** Brand palette candidates for label contrast. */
  textCandidates?: RgbColor[];
  /** Parent/surface color behind outlined buttons. */
  surfaceColor?: RgbColor;
}): Promise<FrameNode> {
  const fillColor = options.fill?.rgb ?? null;
  const useFill = Boolean(fillColor) && !options.outlined;
  const button = createAutoLayoutFrame({
    name: options.name ?? 'Button',
    direction: 'HORIZONTAL',
    gap: 8,
    padding: { top: 14, bottom: 14, left: 24, right: 24 },
    cornerRadius: 8,
    counterAlign: 'CENTER',
    primaryAlign: 'CENTER',
    fill: useFill ? fillColor : null,
  });

  if (!useFill) {
    button.strokes = [{ type: 'SOLID', color: fillColor ?? STRUCTURAL.border }];
    button.strokeWeight = 1;
  }

  const labelBackground =
    useFill && fillColor
      ? fillColor
      : (options.surfaceColor ?? STRUCTURAL.pageBackground);
  const labelColor = getReadableTextColor(labelBackground, {
    preferred: useFill ? null : undefined,
    candidates: options.textCandidates,
    // 15px Bold qualifies as WCAG large text (3:1) — needed for mid-tone accents.
    largeText: true,
  });
  const labelFont = await ensureFontStyle(options.font, 'Bold').catch(() =>
    ensureFontStyle(options.font, 'Semi Bold').catch(() =>
      ensureFontStyle(options.font, 'Medium'),
    ),
  );

  button.appendChild(
    await createText({
      characters: options.label,
      font: labelFont,
      size: 15,
      color: labelColor,
      name: 'Button label',
    }),
  );

  return button;
}

export async function createImagePlaceholder(options: {
  width: number;
  height: number;
  label: string;
  fill?: RgbColor;
  textCandidates?: RgbColor[];
}): Promise<FrameNode> {
  const fill = options.fill ?? STRUCTURAL.surface;
  const placeholder = createAutoLayoutFrame({
    name: 'Beeldplaceholder',
    direction: 'VERTICAL',
    width: options.width,
    height: options.height,
    primaryAxis: 'FIXED',
    counterAxis: 'FIXED',
    primaryAlign: 'CENTER',
    counterAlign: 'CENTER',
    padding: 24,
    fill,
    cornerRadius: 12,
  });

  placeholder.strokes = [{ type: 'SOLID', color: STRUCTURAL.border }];
  placeholder.strokeWeight = 1;

  const labelColor = getReadableTextColor(fill, {
    candidates: options.textCandidates,
  });

  const label = figma.createText();
  await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
  label.name = normalizeGeneratedText('Placeholder label');
  label.fontName = { family: 'Inter', style: 'Medium' };
  label.characters = normalizeGeneratedText(options.label);
  label.fontSize = 14;
  label.fills = [{ type: 'SOLID', color: labelColor }];
  label.textAlignHorizontal = 'CENTER';
  label.layoutAlign = 'STRETCH';
  label.textAutoResize = 'HEIGHT';
  placeholder.appendChild(label);
  if (
    label.parent &&
    'layoutMode' in label.parent &&
    label.parent.layoutMode !== 'NONE'
  ) {
    label.layoutSizingHorizontal = 'FILL';
  }

  return placeholder;
}
