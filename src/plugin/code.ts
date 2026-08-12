import { dispatchUiToPluginMessage } from './message-handlers';

/**
 * Plugin sandbox entry point.
 * Has access to the Figma document API; no DOM access.
 */

figma.showUI(__html__, {
  width: 520,
  height: 700,
  themeColors: true,
});

figma.ui.postMessage({ type: 'PLUGIN_READY' });

figma.ui.onmessage = (rawMessage: unknown) => {
  dispatchUiToPluginMessage(rawMessage);
};
