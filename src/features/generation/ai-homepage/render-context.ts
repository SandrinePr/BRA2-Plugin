/**
 * Fresh render context for each homepage generation run.
 * Never cache Figma Node references between runs.
 */

export type HomepageRenderContext = {
  runId: string;
  startedAt: string;
};

let activeContext: HomepageRenderContext | null = null;

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function beginHomepageRenderContext(): HomepageRenderContext {
  activeContext = {
    runId: `homepage-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    startedAt: new Date().toISOString(),
  };
  console.log('[AI Homepage] render context begin', activeContext);
  return activeContext;
}

export function endHomepageRenderContext(): void {
  console.log('[AI Homepage] render context end', activeContext);
  activeContext = null;
}

export function getHomepageRenderContext(): HomepageRenderContext | null {
  return activeContext;
}
