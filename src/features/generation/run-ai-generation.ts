import type { PluginToUiMessage, UiToPluginMessage } from '../../shared/messages';

type StatusTone = 'info' | 'success' | 'warning' | 'error';

export type GenerationFlowContext = {
  isPending: () => boolean;
  setBusy: (busy: boolean) => void;
  setStatus: (text: string, tone: StatusTone) => void;
  postToPlugin: (message: UiToPluginMessage) => void;
};

export type AiGenerationFlowOptions<TPlan> = {
  context: GenerationFlowContext;
  thinkingStatus: string;
  buildingStatus: string;
  fallbackErrorMessage: string;
  isRequestError: (error: unknown) => error is Error;
  fetchPlan: () => Promise<TPlan>;
  buildPluginMessage: (plan: TPlan) => UiToPluginMessage;
};

/**
 * Shared UI orchestrator for Claude → Figma generation flows.
 * Busy is always cleared in `finally` when the plugin handoff never happened.
 * After a successful postToPlugin, busy stays true until the plugin success/fail message.
 */
export async function runAiGenerationFlow<TPlan>(
  options: AiGenerationFlowOptions<TPlan>,
): Promise<void> {
  const { context } = options;
  if (context.isPending()) {
    return;
  }

  context.setBusy(true);
  context.setStatus(options.thinkingStatus, 'info');

  let handedOffToPlugin = false;
  try {
    const plan = await options.fetchPlan();
    context.setStatus(options.buildingStatus, 'info');
    // Deep-clone so the plugin never receives a live UI-mutated object graph.
    const planCopy = JSON.parse(JSON.stringify(plan)) as TPlan;
    const message = options.buildPluginMessage(planCopy);
    const safeMessage = JSON.parse(JSON.stringify(message)) as UiToPluginMessage;
    context.postToPlugin(safeMessage);
    handedOffToPlugin = true;
  } catch (error) {
    const message =
      options.isRequestError(error) && error.message
        ? error.message
        : options.fallbackErrorMessage;
    context.setStatus(message, 'error');
  } finally {
    if (!handedOffToPlugin) {
      context.setBusy(false);
    }
  }
}

export type GenerationResultHandler = {
  successTypes: ReadonlyArray<PluginToUiMessage['type']>;
  failureTypes: ReadonlyArray<PluginToUiMessage['type']>;
  successMessage: (message: PluginToUiMessage) => string;
};

/**
 * Handles plugin → UI success/failure messages for generation actions.
 */
export function handleGenerationResultMessage(
  message: PluginToUiMessage,
  handlers: readonly GenerationResultHandler[],
  finish: (text: string, tone: StatusTone) => void,
): boolean {
  for (const handler of handlers) {
    if (handler.successTypes.includes(message.type)) {
      finish(handler.successMessage(message), 'success');
      return true;
    }
    if (handler.failureTypes.includes(message.type)) {
      const error =
        'error' in message && typeof message.error === 'string'
          ? message.error
          : 'Er ging iets mis. Probeer het opnieuw.';
      finish(error, 'error');
      return true;
    }
  }
  return false;
}

export function frameNameSuccess(
  prefix: string,
): (message: PluginToUiMessage) => string {
  return (message) => {
    const frameName =
      'frameName' in message && typeof message.frameName === 'string'
        ? message.frameName
        : '';
    return `${prefix}${frameName}`;
  };
}
