import type { UiToPluginMessage } from '../shared/messages';
import { isUiToPluginMessage } from '../shared/messages';
import {
  GenerationError,
  generateTestDesign,
} from '../features/generation/generate-test-design';
import { generateHomepageConcept } from '../features/generation/generate-homepage-concept';
import { generateAiHomepage } from '../features/generation/generate-ai-homepage';
import { generateSocialPost } from '../features/generation/generate-social-post';
import { generateBusinessCard } from '../features/generation/generate-business-card';
import { generateCampaignVisual } from '../features/generation/generate-campaign-visual';
import { generateWebsiteConcept } from '../features/generation/generate-website-concept';

type MessageHandler<T extends UiToPluginMessage = UiToPluginMessage> = (
  message: T,
) => void | Promise<void>;

type HandlerMap = {
  [K in UiToPluginMessage['type']]: (
    message: Extract<UiToPluginMessage, { type: K }>,
  ) => void | Promise<void>;
};

function postSuccess(type: string, frameName: string): void {
  figma.ui.postMessage({ type, frameName });
}

function postFailure(type: string, error: string): void {
  figma.ui.postMessage({ type, error });
}

async function runUserSafeGeneration(
  successType: string,
  failureType: string,
  userMessage: string,
  action: () => Promise<{ frameName: string }>,
): Promise<void> {
  try {
    const result = await action();
    postSuccess(successType, result.frameName);
  } catch (error) {
    console.log('[Generation] plugin handler error', {
      failureType,
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    postFailure(failureType, userMessage);
  }
}

async function runGeneration(
  successType: string,
  failureType: string,
  fallback: string,
  action: () => Promise<{ frameName: string }>,
): Promise<void> {
  try {
    const result = await action();
    postSuccess(successType, result.frameName);
  } catch (error) {
    console.log('[Generation] plugin handler error', {
      failureType,
      name: error instanceof Error ? error.name : typeof error,
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    // Prefer the real error text (incl. renderer stack) over a generic fallback.
    const message =
      error instanceof GenerationError
        ? error.message
        : error instanceof Error
          ? `${error.name}: ${error.message}\n${error.stack ?? ''}`
          : fallback;
    postFailure(failureType, message);
  }
}

const uiToPluginHandlers: HandlerMap = {
  BRANDBOOK_SELECTED: (message) => {
    console.log(`Brandbook selected: ${message.fileName}`);
  },
  BRANDBOOK_EXTRACTED: (message) => {
    console.log(
      `Brandbook extracted: ${message.summary.fileName} ` +
        `(${message.summary.pageCount} pages, ` +
        `${message.summary.characterCount} chars, ` +
        `hasText=${message.summary.hasText})`,
    );
  },
  BRANDBOOK_EXTRACT_FAILED: (message) => {
    console.log(
      `Brandbook extract failed: ${message.fileName} — ${message.error}`,
    );
  },
  BRANDBOOK_ANALYZED: (message) => {
    console.log(`Brandbook analyzed: ${message.brandName || '(unnamed)'}`);
  },
  BRANDBOOK_ANALYZE_FAILED: (message) => {
    console.log(
      `Brandbook analyze failed: ${message.fileName} — ${message.error}`,
    );
  },
  GENERATE_TEST_DESIGN: (message) =>
    runGeneration(
      'GENERATE_TEST_DESIGN_SUCCESS',
      'GENERATE_TEST_DESIGN_FAILED',
      'Het Brand Guide kon niet worden aangemaakt. Probeer het opnieuw.',
      () => generateTestDesign(message.analysis),
    ),
  GENERATE_HOMEPAGE_CONCEPT: (message) =>
    runGeneration(
      'GENERATE_HOMEPAGE_CONCEPT_SUCCESS',
      'GENERATE_HOMEPAGE_CONCEPT_FAILED',
      'Het Website Concept kon niet worden aangemaakt. Probeer het opnieuw.',
      () => generateHomepageConcept(message.analysis),
    ),
  GENERATE_WEBSITE_CONCEPT: (message) =>
    runUserSafeGeneration(
      'GENERATE_WEBSITE_CONCEPT_SUCCESS',
      'GENERATE_WEBSITE_CONCEPT_FAILED',
      'De website kon niet worden opgebouwd. Probeer het opnieuw.',
      () =>
        generateWebsiteConcept({
          plan: JSON.parse(JSON.stringify(message.plan)),
          analysis: JSON.parse(JSON.stringify(message.analysis)),
        }),
    ),
  GENERATE_AI_HOMEPAGE: (message) =>
    runGeneration(
      'GENERATE_AI_HOMEPAGE_SUCCESS',
      'GENERATE_AI_HOMEPAGE_FAILED',
      'Het AI-homepageconcept kon niet worden opgebouwd. Probeer het opnieuw.',
      () =>
        generateAiHomepage({
          // Fresh JSON copies — never reuse prior message object graphs.
          plan: JSON.parse(JSON.stringify(message.plan)),
          analysis: JSON.parse(JSON.stringify(message.analysis)),
        }),
    ),
  GENERATE_SOCIAL_POST: (message) =>
    runGeneration(
      'GENERATE_SOCIAL_POST_SUCCESS',
      'GENERATE_SOCIAL_POST_FAILED',
      'Social Media kon niet worden opgebouwd. Probeer het opnieuw.',
      () =>
        generateSocialPost({
          plan: JSON.parse(JSON.stringify(message.plan)),
          analysis: JSON.parse(JSON.stringify(message.analysis)),
        }),
    ),
  GENERATE_CAMPAIGN_VISUAL: (message) =>
    runGeneration(
      'GENERATE_CAMPAIGN_VISUAL_SUCCESS',
      'GENERATE_CAMPAIGN_VISUAL_FAILED',
      'Meta Campaign kon niet worden opgebouwd. Probeer het opnieuw.',
      () =>
        generateCampaignVisual({
          plan: JSON.parse(JSON.stringify(message.plan)),
          analysis: JSON.parse(JSON.stringify(message.analysis)),
        }),
    ),
  GENERATE_BUSINESS_CARD: (message) =>
    runGeneration(
      'GENERATE_BUSINESS_CARD_SUCCESS',
      'GENERATE_BUSINESS_CARD_FAILED',
      'Business Card kon niet worden opgebouwd. Probeer het opnieuw.',
      () =>
        generateBusinessCard({
          plan: JSON.parse(JSON.stringify(message.plan)),
          analysis: JSON.parse(JSON.stringify(message.analysis)),
        }),
    ),
};

/**
 * Dispatches a typed UI → plugin message to the registered handler.
 * Unknown messages are ignored safely.
 */
export function dispatchUiToPluginMessage(rawMessage: unknown): void {
  if (!isUiToPluginMessage(rawMessage)) {
    return;
  }

  const handler = uiToPluginHandlers[rawMessage.type] as MessageHandler;
  void handler(rawMessage);
}
