import type { RgbColor } from './colors';
import type { ResolvedFont } from './fonts';
import { normalizeGeneratedText } from './text-normalize';

export async function createText(options: {
  characters: string;
  font: ResolvedFont;
  size: number;
  color: RgbColor;
  name?: string;
}): Promise<TextNode> {
  const text = figma.createText();
  text.name = normalizeGeneratedText(options.name ?? 'Text');
  text.fontName = {
    family: options.font.family,
    style: options.font.style,
  };
  text.characters = normalizeGeneratedText(options.characters);
  text.fontSize = options.size;
  text.fills = [{ type: 'SOLID', color: options.color }];
  text.lineHeight = { unit: 'AUTO' };
  return text;
}

/** Mark text to wrap to parent width. Apply FILL only after parenting. */
export function makeTextFillWidth(text: TextNode): void {
  text.layoutAlign = 'STRETCH';
  text.textAutoResize = 'HEIGHT';
}

/** Call after text is appended to an auto-layout parent. */
export function applyTextFillWidth(text: TextNode): void {
  text.layoutAlign = 'STRETCH';
  text.textAutoResize = 'HEIGHT';
  if (
    text.parent &&
    'layoutMode' in text.parent &&
    text.parent.layoutMode !== 'NONE'
  ) {
    text.layoutSizingHorizontal = 'FILL';
  }
}

export async function createInterText(options: {
  characters: string;
  style?: 'Regular' | 'Medium' | 'Semi Bold' | 'Bold';
  size: number;
  color: RgbColor;
  name?: string;
}): Promise<TextNode> {
  const style = options.style ?? 'Regular';
  await figma.loadFontAsync({ family: 'Inter', style });
  return createText({
    characters: options.characters,
    font: {
      family: 'Inter',
      style,
      usedFallback: false,
      requestedFamily: 'Inter',
    },
    size: options.size,
    color: options.color,
    name: options.name,
  });
}
