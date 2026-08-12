/**
 * Layout debug for AI homepage renderer (plugin console).
 * Does not change Claude prompts or plan content.
 */

export type LayoutNodeDump = {
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  parent: string | null;
  autolayout: string | null;
  primaryAxisSizingMode: string | null;
  counterAxisSizingMode: string | null;
  layoutSizingHorizontal: string | null;
  layoutSizingVertical: string | null;
  layoutAlign: string | null;
  layoutGrow: number | null;
  itemSpacing: number | null;
  padding: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  } | null;
  constraints: { horizontal: string; vertical: string } | null;
  flags: string[];
};

export type LayoutDebugReport = {
  generatedAt: string;
  rootName: string;
  rootWidth: number;
  rootHeight: number;
  sectionSummary: Array<{
    name: string;
    kind: string;
    width: number;
    height: number;
    childCount: number;
  }>;
  anomalies: LayoutNodeDump[];
  nodes: LayoutNodeDump[];
};

const TINY_WIDTH = 40;
const TINY_HEIGHT = 20;

export function logHomepagePlanJson(plan: unknown): void {
  console.log('[AI Homepage renderer] FULL PLAN JSON');
  console.log(JSON.stringify(plan, null, 2));
}

export function inspectHomepageLayout(root: FrameNode): LayoutDebugReport {
  const nodes: LayoutNodeDump[] = [];
  walk(root, null, nodes);

  const anomalies = nodes.filter((node) => node.flags.length > 0);
  const sectionSummary = nodes
    .filter((node) => node.parent === root.name && node.type === 'FRAME')
    .map((node) => ({
      name: node.name,
      kind: classifySection(node.name),
      width: node.width,
      height: node.height,
      childCount: countDirectChildren(root, node.name),
    }));

  const report: LayoutDebugReport = {
    generatedAt: new Date().toISOString(),
    rootName: root.name,
    rootWidth: root.width,
    rootHeight: root.height,
    sectionSummary,
    anomalies,
    nodes,
  };

  console.log('[AI Homepage renderer] SECTION SIZES');
  for (const section of sectionSummary) {
    console.log(
      `${section.kind}\twidth=${round(section.width)}\theight=${round(section.height)}\tname=${section.name}\tchildren=${section.childCount}`,
    );
  }

  console.log('[AI Homepage renderer] ANOMALIES', {
    count: anomalies.length,
    items: anomalies.map((node) => ({
      name: node.name,
      type: node.type,
      width: node.width,
      height: node.height,
      flags: node.flags,
      parent: node.parent,
    })),
  });

  console.log('[AI Homepage renderer] FULL NODE DUMP JSON');
  console.log(JSON.stringify(report, null, 2));

  return report;
}

/**
 * Writes a readable debug text frame next to the homepage (not part of the design).
 */
export async function createLayoutDebugFrame(
  report: LayoutDebugReport,
  near: FrameNode,
): Promise<FrameNode> {
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  await figma.loadFontAsync({ family: 'Inter', style: 'Bold' });

  const lines: string[] = [
    'AI Homepage layout debug',
    `Root: ${report.rootName}`,
    `Root size: ${round(report.rootWidth)} × ${round(report.rootHeight)}`,
    '',
    'Sections:',
  ];

  for (const section of report.sectionSummary) {
    lines.push(
      `- ${section.kind}: ${round(section.width)} × ${round(section.height)} (${section.name})`,
    );
  }

  lines.push('', `Anomalies: ${report.anomalies.length}`);
  for (const anomaly of report.anomalies.slice(0, 40)) {
    lines.push(
      `- ${anomaly.name} [${anomaly.type}] ${round(anomaly.width)}×${round(anomaly.height)} :: ${anomaly.flags.join(', ')}`,
    );
  }

  const frame = figma.createFrame();
  frame.name = 'DEBUG – AI Homepage layout';
  frame.setPluginData('isNonDesign', 'true');
  frame.resize(520, 200);
  frame.layoutMode = 'VERTICAL';
  frame.primaryAxisSizingMode = 'AUTO';
  frame.counterAxisSizingMode = 'FIXED';
  frame.paddingTop = 16;
  frame.paddingRight = 16;
  frame.paddingBottom = 16;
  frame.paddingLeft = 16;
  frame.itemSpacing = 8;
  frame.fills = [{ type: 'SOLID', color: { r: 1, g: 0.96, b: 0.9 } }];
  frame.resize(520, Math.max(frame.height, 1));

  const title = figma.createText();
  title.fontName = { family: 'Inter', style: 'Bold' };
  title.characters = 'DEBUG – layout report';
  title.fontSize = 14;
  title.layoutAlign = 'STRETCH';
  frame.appendChild(title);
  title.layoutSizingHorizontal = 'FILL';

  const body = figma.createText();
  body.fontName = { family: 'Inter', style: 'Regular' };
  body.characters = lines.join('\n');
  body.fontSize = 11;
  body.layoutAlign = 'STRETCH';
  body.textAutoResize = 'HEIGHT';
  frame.appendChild(body);
  body.layoutSizingHorizontal = 'FILL';

  frame.x = near.x + near.width + 40;
  frame.y = near.y;
  // Do NOT parent here — `near` is often still unparented during build.
  // Caller places the debug frame after the homepage is on the page.

  return frame;
}

function walk(
  node: SceneNode,
  parentName: string | null,
  out: LayoutNodeDump[],
): void {
  const dump = describeNode(node, parentName);
  out.push(dump);

  if ('children' in node) {
    for (const child of node.children) {
      walk(child, node.name, out);
    }
  }
}

function describeNode(node: SceneNode, parentName: string | null): LayoutNodeDump {
  const width = 'width' in node ? Number(node.width) : NaN;
  const height = 'height' in node ? Number(node.height) : NaN;
  const x = 'x' in node ? Number(node.x) : NaN;
  const y = 'y' in node ? Number(node.y) : NaN;

  const isFrame = node.type === 'FRAME' || node.type === 'COMPONENT' || node.type === 'INSTANCE';
  const frame = isFrame ? (node as FrameNode) : null;

  const flags: string[] = [];
  if (!Number.isFinite(width) || !Number.isFinite(height) || !Number.isFinite(x) || !Number.isFinite(y)) {
    flags.push('non-finite-geometry');
  }
  if (Number.isFinite(width) && width < TINY_WIDTH) flags.push('width<40');
  if (Number.isFinite(height) && height < TINY_HEIGHT) flags.push('height<20');
  if (width === null || height === null) flags.push('null-size');

  if (frame && 'children' in frame) {
    if (frame.children.length === 0) {
      flags.push('empty-frame');
    }

    let contentBottom = 0;
    let contentRight = 0;
    let contentTop = Infinity;
    let contentLeft = Infinity;
    for (const child of frame.children) {
      if (!('x' in child) || !('width' in child)) continue;
      contentLeft = Math.min(contentLeft, child.x);
      contentTop = Math.min(contentTop, child.y);
      contentRight = Math.max(contentRight, child.x + child.width);
      contentBottom = Math.max(contentBottom, child.y + child.height);

      if (child.x + child.width > frame.width + 1 || child.y + child.height > frame.height + 1) {
        flags.push('child-overflow');
      }
      if (child.x < -1 || child.y < -1) {
        flags.push('child-outside-negative');
      }
    }

    if (
      frame.children.length > 0 &&
      Number.isFinite(contentBottom) &&
      frame.height > contentBottom + frame.paddingTop + frame.paddingBottom + 120
    ) {
      flags.push('frame-much-taller-than-content');
    }
    if (
      frame.children.length > 0 &&
      Number.isFinite(contentRight) &&
      frame.width > contentRight + frame.paddingLeft + frame.paddingRight + 120
    ) {
      flags.push('frame-much-wider-than-content');
    }
  }

  return {
    name: node.name,
    type: node.type,
    x,
    y,
    width,
    height,
    parent: parentName,
    autolayout: frame ? frame.layoutMode : null,
    primaryAxisSizingMode: frame ? frame.primaryAxisSizingMode : null,
    counterAxisSizingMode: frame ? frame.counterAxisSizingMode : null,
    layoutSizingHorizontal:
      frame && 'layoutSizingHorizontal' in frame
        ? String(frame.layoutSizingHorizontal)
        : null,
    layoutSizingVertical:
      frame && 'layoutSizingVertical' in frame
        ? String(frame.layoutSizingVertical)
        : null,
    layoutAlign: 'layoutAlign' in node ? String(node.layoutAlign) : null,
    layoutGrow: 'layoutGrow' in node ? Number(node.layoutGrow) : null,
    itemSpacing: frame ? frame.itemSpacing : null,
    padding: frame
      ? {
          top: frame.paddingTop,
          right: frame.paddingRight,
          bottom: frame.paddingBottom,
          left: frame.paddingLeft,
        }
      : null,
    constraints:
      'constraints' in node
        ? {
            horizontal: String(node.constraints.horizontal),
            vertical: String(node.constraints.vertical),
          }
        : null,
    flags: [...new Set(flags)],
  };
}

function classifySection(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes('hero')) return 'Hero';
  if (lower.includes('intro') || lower.includes('about')) return 'About/Intro';
  if (lower.includes('card')) return 'Cards';
  if (lower.includes('footer')) return 'Footer';
  if (lower.includes('header')) return 'Header';
  if (lower.includes('cta')) return 'CTA';
  if (lower.includes('content')) return 'Content';
  if (lower.includes('debug') || lower.includes('notitie')) return 'Notes';
  return 'Section';
}

function countDirectChildren(root: FrameNode, childName: string): number {
  const child = root.children.find((node) => node.name === childName);
  if (!child || !('children' in child)) return 0;
  return child.children.length;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
