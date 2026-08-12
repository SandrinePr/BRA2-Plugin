/**
 * Validates AI homepage layout geometry after build.
 * Errors block delivery; warnings are logged but do not fail generation.
 * Debug / interne-notitie frames are never design blockers.
 */

const MIN_ROOT_WIDTH = 1200;
const MIN_SECTION_WIDTH_RATIO = 0.9;
const MIN_CARD_WIDTH = 220;
const MIN_BODY_TEXT_WIDTH = 180;
const MIN_BUTTON_WIDTH = 120;
const TINY_WIDTH = 40;
const MAX_EMPTY_SECTION_HEIGHT = 1600;

export const NON_DESIGN_PLUGIN_KEY = 'isNonDesign';
export const NON_DESIGN_PLUGIN_VALUE = 'true';

export type LayoutIssueSeverity = 'error' | 'warning';

export type LayoutValidationIssue = {
  severity: LayoutIssueSeverity;
  code: string;
  message: string;
  nodeName: string;
  width?: number;
  height?: number;
};

export type LayoutValidationResult = {
  errors: LayoutValidationIssue[];
  warnings: LayoutValidationIssue[];
};

/** Compact UI text that may naturally be narrower than body/heading columns. */
const COMPACT_TEXT_NAME =
  /^(button label|badge|caption|eyebrow|navigatie|notitie|notities titel|placeholder label|header merk)$/i;

const COMPACT_TEXT_NAME_PARTIAL =
  /button label|badge|caption|eyebrow|^nav\b|navigatie|notitie/i;

const BODY_LIKE_TEXT_NAME =
  /^(body|heading|kaart titel|kaart tekst)$/i;

/** Button containers created by helpers — not the inner "Button label" text. */
const BUTTON_FRAME_NAME =
  /^(button|primary cta|secondary cta|header cta)$/i;

/** Debug / internal notes — fully skipped by design validation. */
const NON_DESIGN_NAME =
  /interne notities|niet-design|internal[_ ]?notes|\bdebug\b|layout debug/i;

export type TextRole = 'body-like' | 'compact' | 'unknown';

export function classifyTextRole(nodeName: string): TextRole {
  const name = nodeName.trim();
  if (COMPACT_TEXT_NAME.test(name) || COMPACT_TEXT_NAME_PARTIAL.test(name)) {
    return 'compact';
  }
  if (BODY_LIKE_TEXT_NAME.test(name)) {
    return 'body-like';
  }
  return 'unknown';
}

export function isButtonFrameName(nodeName: string): boolean {
  return BUTTON_FRAME_NAME.test(nodeName.trim());
}

export function isNonDesignNode(node: SceneNode): boolean {
  if (NON_DESIGN_NAME.test(node.name)) {
    return true;
  }
  if ('getPluginData' in node && typeof node.getPluginData === 'function') {
    try {
      if (node.getPluginData(NON_DESIGN_PLUGIN_KEY) === NON_DESIGN_PLUGIN_VALUE) {
        return true;
      }
    } catch {
      // Plugin data may be unavailable on mocks — ignore.
    }
  }
  return false;
}

/** Mark a node (and optionally its subtree roots) as non-design. */
export function markAsNonDesign(node: SceneNode): void {
  if ('setPluginData' in node && typeof node.setPluginData === 'function') {
    try {
      node.setPluginData(NON_DESIGN_PLUGIN_KEY, NON_DESIGN_PLUGIN_VALUE);
    } catch {
      // Ignore when pluginData is unavailable (tests / mocks).
    }
  }
}

/**
 * Runs layout validation on the real design root only.
 * Throws only on blocker errors inside design nodes.
 */
export function validateHomepageLayout(root: FrameNode): LayoutValidationResult {
  const result = collectHomepageLayoutIssues(root);

  if (result.warnings.length > 0) {
    console.log('[AI Homepage] layout validation warnings', result.warnings);
  }

  if (result.errors.length > 0) {
    const details = result.errors
      .map((issue) => `- [${issue.code}] ${issue.message}`)
      .join('\n');
    console.log('[AI Homepage] layout validation failed', result.errors);
    throw new Error(`Homepage layout validatie mislukt:\n${details}`);
  }

  console.log('[AI Homepage] layout validation ok', {
    rootWidth: root.width,
    rootHeight: root.height,
    sections: root.children.length,
    warningCount: result.warnings.length,
  });

  return result;
}

export function collectHomepageLayoutIssues(
  root: FrameNode,
): LayoutValidationResult {
  const errors: LayoutValidationIssue[] = [];
  const warnings: LayoutValidationIssue[] = [];

  if (!root || root.type !== 'FRAME') {
    errors.push({
      severity: 'error',
      code: 'missing-root',
      message: 'Ontbrekende homepage root-frame.',
      nodeName: root ? String((root as SceneNode).name) : '(null)',
    });
    return { errors, warnings };
  }

  if (!Number.isFinite(root.width) || !Number.isFinite(root.height)) {
    errors.push({
      severity: 'error',
      code: 'root-non-finite',
      message: `Hoofdframe heeft ongeldige maat: ${root.width}×${root.height}.`,
      nodeName: root.name,
      width: root.width,
      height: root.height,
    });
  }

  if (root.width < MIN_ROOT_WIDTH) {
    errors.push({
      severity: 'error',
      code: 'root-too-narrow',
      message: `Hoofdframe te smal: ${Math.round(root.width)}px (min ${MIN_ROOT_WIDTH}).`,
      nodeName: root.name,
      width: root.width,
      height: root.height,
    });
  }

  if (root.width < TINY_WIDTH) {
    errors.push({
      severity: 'error',
      code: 'root-tiny',
      message: `Hoofdframe smaller dan ${TINY_WIDTH}px.`,
      nodeName: root.name,
      width: root.width,
      height: root.height,
    });
  }

  for (const child of root.children) {
    if (child.type !== 'FRAME') continue;
    if (isNonDesignNode(child)) continue;

    const section = child as FrameNode;
    if (section.width < root.width * MIN_SECTION_WIDTH_RATIO) {
      errors.push({
        severity: 'error',
        code: 'section-too-narrow',
        message: `Sectie “${section.name}” te smal: ${Math.round(section.width)}px (< 90% van ${Math.round(root.width)}).`,
        nodeName: section.name,
        width: section.width,
        height: section.height,
      });
    }
    if (
      section.height > MAX_EMPTY_SECTION_HEIGHT &&
      section.children.length < 2
    ) {
      errors.push({
        severity: 'error',
        code: 'section-too-tall',
        message: `Sectie “${section.name}” te hoog zonder content: ${Math.round(section.height)}px.`,
        nodeName: section.name,
        width: section.width,
        height: section.height,
      });
    }
  }

  walk(root, errors, warnings);
  return { errors, warnings };
}

function walk(
  node: SceneNode,
  errors: LayoutValidationIssue[],
  warnings: LayoutValidationIssue[],
): void {
  // Skip entire non-design subtrees (debug frames, internal notes).
  if (node !== null && isNonDesignNode(node)) {
    logNonDesignSkip(node);
    return;
  }

  if (node.type === 'FRAME') {
    validateFrame(node as FrameNode, errors, warnings);
  }

  if (node.type === 'TEXT') {
    validateText(node as TextNode, errors, warnings);
  }

  if ('children' in node) {
    for (const child of node.children) {
      walk(child, errors, warnings);
    }
  }
}

function logNonDesignSkip(node: SceneNode): void {
  console.log('[AI Homepage] skipping non-design node in validator', {
    name: node.name,
    type: node.type,
  });
}

function validateFrame(
  frame: FrameNode,
  errors: LayoutValidationIssue[],
  warnings: LayoutValidationIssue[],
): void {
  if (!Number.isFinite(frame.width) || !Number.isFinite(frame.height)) {
    errors.push({
      severity: 'error',
      code: 'non-finite-geometry',
      message: `Frame “${frame.name}” heeft ongeldige maat.`,
      nodeName: frame.name,
      width: frame.width,
      height: frame.height,
    });
  }

  if (Number.isFinite(frame.width) && frame.width > 0 && frame.width < TINY_WIDTH) {
    errors.push({
      severity: 'error',
      code: 'frame-too-narrow',
      message: `Frame “${frame.name}” smaller dan ${TINY_WIDTH}px (${Math.round(frame.width)}px).`,
      nodeName: frame.name,
      width: frame.width,
      height: frame.height,
    });
  }

  const isCard =
    /kaart|card|intro item/i.test(frame.name) &&
    frame.parent?.type === 'FRAME' &&
    (frame.parent as FrameNode).layoutMode === 'HORIZONTAL';

  if (isCard && frame.width < MIN_CARD_WIDTH) {
    errors.push({
      severity: 'error',
      code: 'card-too-narrow',
      message: `Kaart “${frame.name}” te smal: ${Math.round(frame.width)}px (min ${MIN_CARD_WIDTH}).`,
      nodeName: frame.name,
      width: frame.width,
      height: frame.height,
    });
  }

  // Validate button containers, not their label text nodes.
  if (isButtonFrameName(frame.name) && frame.width < MIN_BUTTON_WIDTH) {
    warnings.push({
      severity: 'warning',
      code: 'button-narrow',
      message: `Knop “${frame.name}” smal: ${Math.round(frame.width)}px (verwacht ≥ ${MIN_BUTTON_WIDTH}).`,
      nodeName: frame.name,
      width: frame.width,
      height: frame.height,
    });
  }

  if (frame.parent && frame.parent.type === 'FRAME') {
    if (isNonDesignNode(frame.parent)) {
      return;
    }
    const parent = frame.parent as FrameNode;
    if (
      Number.isFinite(frame.x) &&
      Number.isFinite(frame.width) &&
      Number.isFinite(parent.width) &&
      (frame.x + frame.width > parent.width + 2 || frame.x < -2)
    ) {
      errors.push({
        severity: 'error',
        code: 'child-overflow',
        message: `Frame “${frame.name}” overflowt buiten parent “${parent.name}”.`,
        nodeName: frame.name,
        width: frame.width,
        height: frame.height,
      });
    }
  }
}

function validateText(
  text: TextNode,
  errors: LayoutValidationIssue[],
  warnings: LayoutValidationIssue[],
): void {
  if (!Number.isFinite(text.width) || !Number.isFinite(text.height)) {
    errors.push({
      severity: 'error',
      code: 'text-non-finite',
      message: `Tekst “${text.name}” heeft ongeldige maat.`,
      nodeName: text.name,
      width: text.width,
      height: text.height,
    });
    return;
  }

  const role = classifyTextRole(text.name);
  const chars = text.characters.replace(/\s/g, '').length;
  const rawChars = text.characters.trim().length;

  // Letter-per-letter wrap is always a blocker for readable design content.
  if (chars > 8 && text.width > 0 && text.width < TINY_WIDTH && text.height > chars * 10) {
    errors.push({
      severity: 'error',
      code: 'text-letter-wrap',
      message: `Tekst “${text.name}” wrapt letter-voor-letter (${Math.round(text.width)}×${Math.round(text.height)}).`,
      nodeName: text.name,
      width: text.width,
      height: text.height,
    });
    return;
  }

  if (text.parent && text.parent.type === 'FRAME') {
    if (isNonDesignNode(text.parent)) {
      return;
    }
    const parent = text.parent as FrameNode;
    if (
      Number.isFinite(text.x) &&
      Number.isFinite(parent.width) &&
      (text.x + text.width > parent.width + 2 || text.x < -2)
    ) {
      errors.push({
        severity: 'error',
        code: 'text-overflow',
        message: `Tekst “${text.name}” overflowt buiten parent “${parent.name}”.`,
        nodeName: text.name,
        width: text.width,
        height: text.height,
      });
    }

    // Compact labels: only warn when the *parent* is extremely narrow.
    if (role === 'compact' && parent.width > 0 && parent.width < TINY_WIDTH) {
      warnings.push({
        severity: 'warning',
        code: 'compact-text-parent-tiny',
        message: `Korte tekst “${text.name}” zit in extreem smalle parent (${Math.round(parent.width)}px).`,
        nodeName: text.name,
        width: text.width,
        height: text.height,
      });
    }
  }

  // Body/heading copy needs a usable column width.
  if (role === 'body-like' && rawChars > 12 && text.width < MIN_BODY_TEXT_WIDTH) {
    errors.push({
      severity: 'error',
      code: 'text-too-narrow',
      message: `Body/heading “${text.name}” te smal: ${Math.round(text.width)}px (min ${MIN_BODY_TEXT_WIDTH}).`,
      nodeName: text.name,
      width: text.width,
      height: text.height,
    });
    return;
  }

  // Unknown longer text: warning only — do not fail generation.
  if (
    role === 'unknown' &&
    rawChars > 24 &&
    text.width < MIN_BODY_TEXT_WIDTH &&
    text.width >= TINY_WIDTH
  ) {
    warnings.push({
      severity: 'warning',
      code: 'text-narrow-suspect',
      message: `Tekst “${text.name}” smal (${Math.round(text.width)}px); geen blocker.`,
      nodeName: text.name,
      width: text.width,
      height: text.height,
    });
  }
}
