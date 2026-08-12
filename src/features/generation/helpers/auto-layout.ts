import type { RgbColor } from './colors';
import { normalizeGeneratedText } from './text-normalize';

export type AutoLayoutOptions = {
  name: string;
  direction?: 'HORIZONTAL' | 'VERTICAL';
  width?: number;
  height?: number;
  padding?: number | { top?: number; right?: number; bottom?: number; left?: number };
  gap?: number;
  fill?: RgbColor | null;
  primaryAxis?: 'AUTO' | 'FIXED';
  counterAxis?: 'AUTO' | 'FIXED';
  primaryAlign?: 'MIN' | 'CENTER' | 'MAX' | 'SPACE_BETWEEN';
  counterAlign?: 'MIN' | 'CENTER' | 'MAX';
  /**
   * Intent: fill the parent's cross-axis once parented.
   * For VERTICAL parents this is width; for HORIZONTAL parents this is height.
   * Prefer ensureFillWidth() / ensurePrimaryFill() after appendChild.
   */
  stretch?: boolean;
  /** Grow along the parent's primary axis once parented. */
  grow?: number;
  cornerRadius?: number;
};

/**
 * Creates an auto-layout frame.
 * Never sets layoutSizing*=FILL before parenting (Figma throws).
 */
export function createAutoLayoutFrame(options: AutoLayoutOptions): FrameNode {
  const frame = figma.createFrame();
  frame.name = normalizeGeneratedText(options.name);
  frame.layoutMode = options.direction ?? 'VERTICAL';
  frame.itemSpacing = options.gap ?? 0;
  frame.primaryAxisAlignItems = options.primaryAlign ?? 'MIN';
  frame.counterAxisAlignItems = options.counterAlign ?? 'MIN';
  frame.clipsContent = false;

  if (typeof options.cornerRadius === 'number') {
    frame.cornerRadius = options.cornerRadius;
  }

  const padding = normalizePadding(options.padding);
  frame.paddingTop = padding.top;
  frame.paddingRight = padding.right;
  frame.paddingBottom = padding.bottom;
  frame.paddingLeft = padding.left;

  if (options.fill) {
    frame.fills = [{ type: 'SOLID', color: options.fill }];
  } else if (options.fill === null) {
    frame.fills = [];
  }

  applyUnparentedSizing(frame, options);

  if (options.stretch) {
    frame.layoutAlign = 'STRETCH';
  }
  if (typeof options.grow === 'number' && options.grow > 0) {
    frame.layoutGrow = options.grow;
  }

  return frame;
}

export function appendAutoLayoutChild(
  parent: FrameNode,
  child: SceneNode & LayoutMixin,
): void {
  parent.appendChild(child);
  applyParentedLayoutSizing(child);
}

/**
 * Fill parent WIDTH (layoutSizingHorizontal=FILL).
 * Correct for children of VERTICAL auto-layout parents (page sections, etc.).
 */
export function ensureFillWidth(node: SceneNode & LayoutMixin): void {
  assertAutoLayoutParent(node, 'ensureFillWidth');
  node.layoutAlign = 'STRETCH';
  node.layoutSizingHorizontal = 'FILL';
}

/**
 * Grow to fill remaining width inside a HORIZONTAL auto-layout parent.
 * Parent must already have a resolved width (fixed or FILL from its parent).
 */
export function ensureGrowWidth(node: SceneNode & LayoutMixin): void {
  assertAutoLayoutParent(node, 'ensureGrowWidth');
  const parent = node.parent as FrameNode;
  if (parent.layoutMode !== 'HORIZONTAL') {
    ensureFillWidth(node);
    return;
  }
  if (node.layoutGrow <= 0) {
    node.layoutGrow = 1;
  }
  node.layoutSizingHorizontal = 'FILL';
}

/**
 * Fill along the parent's primary axis.
 * - Vertical parent → horizontal FILL (width)
 * - Horizontal parent → horizontal FILL + grow (width share for cards)
 */
export function ensurePrimaryFill(node: SceneNode & LayoutMixin): void {
  assertAutoLayoutParent(node, 'ensurePrimaryFill');
  const parent = node.parent as FrameNode;
  if (parent.layoutMode === 'VERTICAL') {
    node.layoutAlign = 'STRETCH';
    node.layoutSizingHorizontal = 'FILL';
    return;
  }
  if (parent.layoutMode === 'HORIZONTAL') {
    if (node.layoutGrow <= 0) {
      node.layoutGrow = 1;
    }
    node.layoutSizingHorizontal = 'FILL';
  }
}

function applyParentedLayoutSizing(node: SceneNode & LayoutMixin): void {
  if (!node.parent || !('layoutMode' in node.parent) || node.parent.layoutMode === 'NONE') {
    return;
  }

  const parent = node.parent as FrameNode;
  if (parent.layoutMode === 'VERTICAL' && node.layoutAlign === 'STRETCH') {
    node.layoutSizingHorizontal = 'FILL';
    return;
  }
  if (parent.layoutMode === 'HORIZONTAL' && node.layoutGrow > 0) {
    node.layoutSizingHorizontal = 'FILL';
  }
}

function assertAutoLayoutParent(node: SceneNode & LayoutMixin, label: string): void {
  if (!node.parent || !('layoutMode' in node.parent) || node.parent.layoutMode === 'NONE') {
    throw new Error(
      `${label}: node "${node.name}" has no auto-layout parent (parent=${
        node.parent ? node.parent.type : 'null'
      }).`,
    );
  }
}

function applyUnparentedSizing(frame: FrameNode, options: AutoLayoutOptions): void {
  const hasFixedWidth = typeof options.width === 'number';
  const hasFixedHeight = typeof options.height === 'number';
  const width = hasFixedWidth ? sanitizeSize(options.width!) : undefined;
  const height = hasFixedHeight ? sanitizeSize(options.height!) : undefined;

  if (hasFixedWidth && hasFixedHeight) {
    frame.primaryAxisSizingMode = options.primaryAxis ?? 'FIXED';
    frame.counterAxisSizingMode = options.counterAxis ?? 'FIXED';
    frame.resize(width!, height!);
    return;
  }

  if (hasFixedWidth) {
    frame.primaryAxisSizingMode = options.primaryAxis ?? 'AUTO';
    frame.counterAxisSizingMode = options.counterAxis ?? 'FIXED';
    frame.resize(width!, Math.max(frame.height, 1));
    return;
  }

  if (hasFixedHeight) {
    frame.primaryAxisSizingMode = options.primaryAxis ?? 'FIXED';
    frame.counterAxisSizingMode = options.counterAxis ?? 'AUTO';
    frame.resize(Math.max(frame.width, 1), height!);
    return;
  }

  frame.primaryAxisSizingMode = options.primaryAxis ?? 'AUTO';
  frame.counterAxisSizingMode = options.counterAxis ?? 'AUTO';
}

function sanitizeSize(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }
  return value;
}

function normalizePadding(
  padding: AutoLayoutOptions['padding'],
): { top: number; right: number; bottom: number; left: number } {
  if (typeof padding === 'number') {
    return { top: padding, right: padding, bottom: padding, left: padding };
  }

  return {
    top: padding?.top ?? 0,
    right: padding?.right ?? 0,
    bottom: padding?.bottom ?? 0,
    left: padding?.left ?? 0,
  };
}
