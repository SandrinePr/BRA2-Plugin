/**
 * Renderer step tracer for social-post Figma build.
 * Surfaces exact failure location — never swallows errors.
 */

export type RendererStep = {
  step: string;
  functionName: string;
  lastNodeName: string | null;
  lastNodeType: string | null;
  lastNodeId: string | null;
};

let current: RendererStep = {
  step: '(not started)',
  functionName: '(not started)',
  lastNodeName: null,
  lastNodeType: null,
  lastNodeId: null,
};

export function resetRendererTrace(functionName: string): void {
  current = {
    step: 'start',
    functionName,
    lastNodeName: null,
    lastNodeType: null,
    lastNodeId: null,
  };
  console.log('[Social renderer] trace reset', current);
}

export function traceStep(step: string, functionName: string): void {
  current = {
    ...current,
    step,
    functionName,
  };
  console.log('[Social renderer] step', current);
}

export function traceNode(
  step: string,
  functionName: string,
  node: SceneNode,
): void {
  current = {
    step,
    functionName,
    lastNodeName: node.name,
    lastNodeType: node.type,
    lastNodeId: node.id,
  };
  console.log('[Social renderer] node ok', {
    step,
    functionName,
    name: node.name,
    type: node.type,
    id: node.id,
    width: 'width' in node ? node.width : null,
    height: 'height' in node ? node.height : null,
  });
}

export function getRendererTrace(): RendererStep {
  return { ...current };
}

export function formatRendererError(error: unknown): string {
  const trace = getRendererTrace();
  const err = error instanceof Error ? error : new Error(String(error));
  const nullish = findNullishReferences(err.message);

  const lines = [
    `Social renderer failed at step: ${trace.step}`,
    `function: ${trace.functionName}`,
    `lastSuccessfulNode: ${trace.lastNodeType ?? 'none'} "${trace.lastNodeName ?? ''}" (${trace.lastNodeId ?? 'n/a'})`,
    `errorName: ${err.name}`,
    `errorMessage: ${err.message}`,
    nullish ? `nullishHint: ${nullish}` : null,
    'stack:',
    err.stack ?? '(no stack)',
  ].filter((line): line is string => line !== null);

  const text = lines.join('\n');
  console.log('[Social renderer] FULL ERROR\n' + text);
  return text;
}

function findNullishReferences(message: string): string | null {
  const patterns = [
    /Cannot read propert(?:y|ies) of (undefined|null)/i,
    /(undefined|null) is not an object/i,
    /reading ['"](\w+)['"]/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(message);
    if (match) {
      return match[0];
    }
  }
  if (/\bundefined\b/i.test(message)) return 'message mentions undefined';
  if (/\bnull\b/i.test(message)) return 'message mentions null';
  return null;
}
