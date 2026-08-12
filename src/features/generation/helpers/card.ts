import { STRUCTURAL } from './colors';
import { createAutoLayoutFrame } from './auto-layout';
import type { ResolvedFont } from './fonts';
import { ensureFontStyle } from './fonts';
import { createInterText, createText, makeTextFillWidth, applyTextFillWidth } from './text';

export async function createInfoCard(options: {
  title: string;
  body: string;
  titleFont: ResolvedFont;
  name?: string;
  /** Fixed width for horizontal grids (avoids HUG + FILL text collapse). */
  width?: number;
}): Promise<FrameNode> {
  const hasFixedWidth = typeof options.width === 'number' && options.width > 0;
  const card = createAutoLayoutFrame({
    name: options.name ?? 'Kaart',
    direction: 'VERTICAL',
    gap: 12,
    padding: 24,
    fill: STRUCTURAL.surface,
    cornerRadius: 12,
    // Do NOT set stretch: in a HORIZONTAL parent STRETCH = height, not width.
    // Prefer fixed width for grids; grow only when sharing a sized row without fixed width.
    grow: hasFixedWidth ? 0 : 1,
    width: hasFixedWidth ? options.width : undefined,
    primaryAxis: 'AUTO',
    counterAxis: hasFixedWidth ? 'FIXED' : 'AUTO',
  });

  card.strokes = [{ type: 'SOLID', color: STRUCTURAL.border }];
  card.strokeWeight = 1;

  const titleFont = await ensureFontStyle(options.titleFont, 'Semi Bold');
  const title = await createText({
    characters: options.title,
    font: titleFont,
    size: 18,
    color: STRUCTURAL.text,
    name: 'Kaart titel',
  });
  makeTextFillWidth(title);
  card.appendChild(title);
  applyTextFillWidth(title);

  const body = await createInterText({
    characters: options.body,
    style: 'Regular',
    size: 14,
    color: STRUCTURAL.mutedText,
    name: 'Kaart tekst',
  });
  makeTextFillWidth(body);
  card.appendChild(body);
  applyTextFillWidth(body);

  return card;
}
