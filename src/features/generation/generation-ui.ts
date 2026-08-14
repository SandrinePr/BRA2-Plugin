import {
  BusinessCardPlanRequestError,
  requestBusinessCardPlan,
} from '../../services/analysis/generate-business-card-api';
import {
  SocialPostPlanRequestError,
  requestSocialPostPlan,
} from '../../services/analysis/generate-social-post-api';
import {
  CampaignVisualPlanRequestError,
  requestCampaignVisualPlan,
} from '../../services/analysis/generate-campaign-visual-api';
import {
  WebsiteConceptPlanRequestError,
  requestWebsiteConceptPlan,
} from '../../services/analysis/generate-website-concept-api';
import type { PluginToUiMessage, UiToPluginMessage } from '../../shared/messages';
import { isPluginToUiMessage } from '../../shared/messages';
import {
  getLastBrandAnalysis,
  getLastBrandbookExtract,
  getSocialMediaSettings,
} from '../brandbook/brandbook-store';
import {
  frameNameSuccess,
  handleGenerationResultMessage,
  runAiGenerationFlow,
  type GenerationResultHandler,
} from './run-ai-generation';

type StatusTone = 'info' | 'success' | 'warning' | 'error';

type GenerationUiOptions = {
  mount: HTMLElement;
  statusMessage: HTMLParagraphElement;
  setStatus: (text: string, tone: StatusTone) => void;
  onBusyChange?: (busy: boolean) => void;
  onGenerationFinished?: (tone: StatusTone) => void;
};

const GENERATION_RESULT_HANDLERS: readonly GenerationResultHandler[] = [
  {
    successTypes: ['GENERATE_TEST_DESIGN_SUCCESS'],
    failureTypes: ['GENERATE_TEST_DESIGN_FAILED'],
    successMessage: frameNameSuccess('Brand Guide aangemaakt: '),
  },
  {
    successTypes: ['GENERATE_WEBSITE_CONCEPT_SUCCESS'],
    failureTypes: ['GENERATE_WEBSITE_CONCEPT_FAILED'],
    successMessage: frameNameSuccess('Website Concept aangemaakt: '),
  },
  {
    successTypes: ['GENERATE_SOCIAL_POST_SUCCESS'],
    failureTypes: ['GENERATE_SOCIAL_POST_FAILED'],
    successMessage: frameNameSuccess('Social Media aangemaakt: '),
  },
  {
    successTypes: ['GENERATE_CAMPAIGN_VISUAL_SUCCESS'],
    failureTypes: ['GENERATE_CAMPAIGN_VISUAL_FAILED'],
    successMessage: frameNameSuccess('Meta Campaign aangemaakt: '),
  },
  {
    successTypes: ['GENERATE_BUSINESS_CARD_SUCCESS'],
    failureTypes: ['GENERATE_BUSINESS_CARD_FAILED'],
    successMessage: frameNameSuccess('Business Card aangemaakt: '),
  },
];

/**
 * UI controls for Figma generation actions.
 * Kept separate from the brandbook analysis flow.
 */
export function initGenerationUi(options: GenerationUiOptions): {
  show: () => void;
  hide: () => void;
} {
  const { mount, setStatus, onBusyChange, onGenerationFinished } = options;

  mount.innerHTML = `
    <button type="button" id="generate-test-design" class="btn btn--secondary" hidden>
      Genereer Brand Guide
    </button>
    <button type="button" id="generate-homepage-concept" class="btn btn--secondary" hidden>
      Genereer Website Concept
    </button>
    <button type="button" id="generate-social-post" class="btn btn--secondary" hidden>
      Genereer Social Media
    </button>
    <button type="button" id="generate-campaign-visual" class="btn btn--secondary" hidden>
      Genereer Meta Campaign
    </button>
    <button type="button" id="generate-business-card" class="btn btn--secondary" hidden>
      Genereer Business Card
    </button>
  `;

  const testDesignButton = mount.querySelector<HTMLButtonElement>('#generate-test-design');
  const homepageButton = mount.querySelector<HTMLButtonElement>(
    '#generate-homepage-concept',
  );
  const socialPostButton = mount.querySelector<HTMLButtonElement>('#generate-social-post');
  const campaignVisualButton = mount.querySelector<HTMLButtonElement>(
    '#generate-campaign-visual',
  );
  const businessCardButton = mount.querySelector<HTMLButtonElement>(
    '#generate-business-card',
  );

  if (
    !testDesignButton ||
    !homepageButton ||
    !socialPostButton ||
    !campaignVisualButton ||
    !businessCardButton
  ) {
    throw new Error('Generation UI markup is incomplete.');
  }

  const actionButtons = [
    testDesignButton,
    homepageButton,
    socialPostButton,
    campaignVisualButton,
    businessCardButton,
  ];
  let pending = false;

  const setBusy = (busy: boolean) => {
    pending = busy;
    for (const button of actionButtons) {
      button.disabled = busy;
    }
    onBusyChange?.(busy);
  };

  const flowContext = {
    isPending: () => pending,
    setBusy,
    setStatus,
    postToPlugin,
  };

  testDesignButton.addEventListener('click', () => {
    requestLocalGeneration({
      isPending: () => pending,
      setBusy,
      setStatus,
      loadingMessage: 'Brand Guide wordt gegenereerd…',
      messageType: 'GENERATE_TEST_DESIGN',
    });
  });

  homepageButton.addEventListener('click', () => {
    const analysis = requireAnalysis(setStatus);
    if (!analysis) {
      return;
    }

    void runAiGenerationFlow({
      context: flowContext,
      thinkingStatus: 'Website Concept wordt bedacht…',
      buildingStatus: 'Website Concept wordt opgebouwd in Figma…',
      fallbackErrorMessage:
        'De website kon niet worden opgebouwd. Probeer het opnieuw.',
      isRequestError: (error): error is WebsiteConceptPlanRequestError =>
        error instanceof WebsiteConceptPlanRequestError,
      fetchPlan: () =>
        requestWebsiteConceptPlan({
          analysis,
          fileName: getLastBrandbookExtract()?.fileName,
        }),
      buildPluginMessage: (plan) => ({
        type: 'GENERATE_WEBSITE_CONCEPT',
        plan,
        analysis: JSON.parse(JSON.stringify(analysis)),
      }),
    });
  });

  socialPostButton.addEventListener('click', () => {
    const analysis = requireAnalysis(setStatus);
    if (!analysis) {
      return;
    }

    void runAiGenerationFlow({
      context: flowContext,
      thinkingStatus: 'Social Media wordt bedacht…',
      buildingStatus: 'Social Media wordt opgebouwd in Figma…',
      fallbackErrorMessage:
        'Social Media kon niet worden bedacht. Probeer het opnieuw.',
      isRequestError: (error): error is SocialPostPlanRequestError =>
        error instanceof SocialPostPlanRequestError,
      fetchPlan: () =>
        requestSocialPostPlan({
          analysis,
          fileName: getLastBrandbookExtract()?.fileName,
          settings: getSocialMediaSettings(),
        }),
      buildPluginMessage: (plan) => ({
        type: 'GENERATE_SOCIAL_POST',
        plan,
        analysis: JSON.parse(JSON.stringify(analysis)),
      }),
    });
  });

  campaignVisualButton.addEventListener('click', () => {
    const analysis = requireAnalysis(setStatus);
    if (!analysis) {
      return;
    }

    void runAiGenerationFlow({
      context: flowContext,
      thinkingStatus: 'Meta Campaign wordt bedacht…',
      buildingStatus: 'Meta Campaign wordt opgebouwd in Figma…',
      fallbackErrorMessage:
        'Meta Campaign kon niet worden bedacht. Probeer het opnieuw.',
      isRequestError: (error): error is CampaignVisualPlanRequestError =>
        error instanceof CampaignVisualPlanRequestError,
      fetchPlan: () =>
        requestCampaignVisualPlan({
          analysis,
          fileName: getLastBrandbookExtract()?.fileName,
        }),
      buildPluginMessage: (plan) => ({
        type: 'GENERATE_CAMPAIGN_VISUAL',
        plan,
        analysis: JSON.parse(JSON.stringify(analysis)),
      }),
    });
  });

  businessCardButton.addEventListener('click', () => {
    const analysis = requireAnalysis(setStatus);
    if (!analysis) {
      return;
    }

    void runAiGenerationFlow({
      context: flowContext,
      thinkingStatus: 'Business Card wordt bedacht…',
      buildingStatus: 'Business Card wordt opgebouwd in Figma…',
      fallbackErrorMessage:
        'Business Card kon niet worden bedacht. Probeer het opnieuw.',
      isRequestError: (error): error is BusinessCardPlanRequestError =>
        error instanceof BusinessCardPlanRequestError,
      fetchPlan: () =>
        requestBusinessCardPlan({
          analysis,
          fileName: getLastBrandbookExtract()?.fileName,
        }),
      buildPluginMessage: (plan) => ({
        type: 'GENERATE_BUSINESS_CARD',
        plan,
        analysis: JSON.parse(JSON.stringify(analysis)),
      }),
    });
  });

  window.addEventListener('message', (event: MessageEvent) => {
    const pluginMessage = (event.data as { pluginMessage?: unknown } | undefined)
      ?.pluginMessage;
    if (!isPluginToUiMessage(pluginMessage)) {
      return;
    }
    handlePluginMessage(pluginMessage, {
      setStatus,
      setBusy,
      actionButtons,
      onGenerationFinished,
    });
  });

  return {
    show: () => {
      mount.hidden = false;
      for (const button of actionButtons) {
        button.hidden = false;
        button.disabled = false;
      }
    },
    hide: () => {
      mount.hidden = true;
      for (const button of actionButtons) {
        button.hidden = true;
        button.disabled = true;
      }
      pending = false;
    },
  };
}

function requireAnalysis(
  setStatus: (text: string, tone: StatusTone) => void,
): ReturnType<typeof getLastBrandAnalysis> {
  const analysis = getLastBrandAnalysis();
  if (!analysis) {
    setStatus(
      'Geen analyse beschikbaar. Voer eerst een brandbook-analyse uit.',
      'error',
    );
    return null;
  }
  return analysis;
}

function requestLocalGeneration(options: {
  isPending: () => boolean;
  setBusy: (busy: boolean) => void;
  setStatus: (text: string, tone: StatusTone) => void;
  loadingMessage: string;
  messageType: 'GENERATE_TEST_DESIGN';
}): void {
  if (options.isPending()) {
    return;
  }

  const analysis = requireAnalysis(options.setStatus);
  if (!analysis) {
    return;
  }

  options.setBusy(true);
  options.setStatus(options.loadingMessage, 'info');
  try {
    postToPlugin({
      type: options.messageType,
      analysis: JSON.parse(JSON.stringify(analysis)),
    });
  } catch (error) {
    options.setBusy(false);
    options.setStatus(
      error instanceof Error ? error.message : 'Generatie kon niet worden gestart.',
      'error',
    );
  }
}

function handlePluginMessage(
  message: PluginToUiMessage,
  context: {
    setStatus: (text: string, tone: StatusTone) => void;
    setBusy: (busy: boolean) => void;
    actionButtons: HTMLButtonElement[];
    onGenerationFinished?: (tone: StatusTone) => void;
  },
): void {
  if (message.type === 'GENERATE_WEBSITE_CONCEPT_PROGRESS') {
    context.setStatus(
      `Website Concept: pagina ${message.current}/${message.total} — ${message.pageTitle}…`,
      'info',
    );
    return;
  }

  handleGenerationResultMessage(message, GENERATION_RESULT_HANDLERS, (text, tone) => {
    context.setBusy(false);
    for (const button of context.actionButtons) {
      button.hidden = false;
    }
    context.setStatus(text, tone);
    context.onGenerationFinished?.(tone);
  });
}

function postToPlugin(message: UiToPluginMessage): void {
  parent.postMessage({ pluginMessage: message }, '*');
}
