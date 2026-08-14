import {
  BrandAnalysisRequestError,
  requestBrandbookAnalysis,
} from '../../services/analysis/analyze-brandbook-api';
import { extractTextFromPdf, PdfReadError } from '../../services/pdf';
import type { BrandbookPdfExtract } from '../../services/pdf/types';
import {
  createRootBreadcrumb,
  downloadSharePointBrandbookFile,
  listSharePointItems,
  popBreadcrumb,
  pushBreadcrumb,
  SharePointRequestError,
  truncateBreadcrumb,
} from '../../services/sharepoint/sharepoint-api';
import type {
  SharePointBreadcrumbItem,
  SharePointItem,
} from '../../../shared/sharepoint';
import type { UiToPluginMessage } from '../../shared/messages';
import { initGenerationUi } from '../generation/generation-ui';
import { renderAnalysisOverview } from './analysis-result-view';
import { createSocialMediaSettings } from './social-media-settings';
import {
  clearBrandbookSession,
  getLastBrandAnalysis,
  setLastBrandAnalysis,
  setLastBrandbookExtract,
  setSocialMediaSettings,
} from './brandbook-store';

/**
 * Brandbook selection (local PDF or SharePoint folder browser),
 * PDF extraction, and Claude analysis via the local backend.
 */

const OCR_NOTICE =
  'Deze PDF bevat weinig of geen uitleesbare tekst. Analyse gebeurt via pagina-afbeeldingen (visueel).';

type BrandbookSource = 'local' | 'sharepoint';

export function initBrandbookPanel(root: HTMLElement): void {
  root.innerHTML = `
    <section class="panel" aria-labelledby="brandbook-title">
      <header class="panel__header">
        <p id="step-indicator" class="step-indicator">Stap 1 van 4 · Bron</p>
        <h1 id="brandbook-title" class="panel__title">Visual Generator</h1>
        <p id="step-subtitle" class="panel__subtitle">Kies een bron en selecteer je brandbook.</p>
      </header>

      <div class="panel__body">
        <div id="step-1" class="step-panel" data-step="1">
          <fieldset class="source-field">
            <legend class="field__label">Bron</legend>
            <div class="source-toggle" role="group" aria-label="Brandbookbron">
              <label class="source-option">
                <input type="radio" name="brandbook-source" value="local" checked />
                <span>Lokale PDF</span>
              </label>
              <label class="source-option">
                <input type="radio" name="brandbook-source" value="sharepoint" />
                <span>SharePoint</span>
              </label>
            </div>
          </fieldset>

          <div id="local-source-panel" class="source-panel">
            <div class="field">
              <label class="field__label" for="brandbook-input">Brandbook (PDF)</label>
              <div class="file-row">
                <input
                  id="brandbook-input"
                  class="file-input"
                  type="file"
                  accept="application/pdf,.pdf"
                />
                <button type="button" id="select-brandbook" class="btn btn--secondary">
                  Selecteer PDF
                </button>
              </div>
              <p id="file-name" class="file-name" aria-live="polite">Nog geen bestand geselecteerd</p>
            </div>
          </div>

          <div id="sharepoint-source-panel" class="source-panel" hidden>
            <div class="field">
              <span class="field__label">SharePoint</span>
              <button type="button" id="open-sharepoint-root" class="btn btn--secondary">
                Open SharePoint-mappen
              </button>
              <div id="sharepoint-browser" class="sharepoint-browser" hidden>
                <div class="sharepoint-browser__nav">
                  <button type="button" id="sharepoint-back" class="btn btn--secondary" hidden>
                    Terug
                  </button>
                  <p id="sharepoint-current-folder" class="sharepoint-browser__folder"></p>
                </div>
                <nav id="sharepoint-breadcrumb" class="sharepoint-breadcrumb" aria-label="Pad"></nav>
                <div id="sharepoint-list" class="sharepoint-list"></div>
              </div>
              <button type="button" id="use-sharepoint-brandbook" class="btn btn--secondary" disabled hidden>
                Gebruik dit brandbook
              </button>
              <p id="sharepoint-file-name" class="file-name" aria-live="polite" hidden></p>
            </div>
          </div>
        </div>

        <div id="step-2" class="step-panel" data-step="2" hidden>
          <p id="selected-file-summary" class="file-name file-name--selected"></p>
          <button type="button" id="analyze-brandbook" class="btn btn--primary" disabled>
            Brandbook analyseren
          </button>
          <div id="extract-result" class="extract-result" hidden></div>
          <div id="analysis-result" class="analysis-result" hidden></div>
        </div>

        <div id="step-3" class="step-panel" data-step="3" hidden>
          <p class="step-copy">Kies welk ontwerp je wilt genereren op basis van de analyse.</p>
          <div id="generation-actions"></div>
        </div>

        <div id="step-4" class="step-panel" data-step="4" hidden>
          <p class="step-copy">Resultaat van de laatste actie.</p>
          <div class="step-result-actions">
            <button type="button" id="back-to-generators" class="btn btn--secondary">
              Opnieuw genereren
            </button>
            <button type="button" id="restart-flow" class="btn btn--secondary">
              Opnieuw beginnen
            </button>
          </div>
        </div>

        <p id="status-message" class="status" role="status" aria-live="polite" hidden></p>
      </div>

      <footer class="step-nav">
        <button type="button" id="step-back" class="btn btn--secondary" hidden>
          Terug
        </button>
        <button type="button" id="step-next" class="btn btn--primary">
          Volgende
        </button>
      </footer>
    </section>
  `;

  const fileInput = root.querySelector<HTMLInputElement>('#brandbook-input');
  const selectButton = root.querySelector<HTMLButtonElement>('#select-brandbook');
  const analyzeButton = root.querySelector<HTMLButtonElement>('#analyze-brandbook');
  const fileNameLabel = root.querySelector<HTMLParagraphElement>('#file-name');
  const statusMessage = root.querySelector<HTMLParagraphElement>('#status-message');
  const extractResult = root.querySelector<HTMLDivElement>('#extract-result');
  const analysisResult = root.querySelector<HTMLDivElement>('#analysis-result');
  const step2Panel = root.querySelector<HTMLDivElement>('#step-2');
  const generationActions = root.querySelector<HTMLDivElement>('#generation-actions');
  const localPanel = root.querySelector<HTMLDivElement>('#local-source-panel');
  const sharePointPanel = root.querySelector<HTMLDivElement>('#sharepoint-source-panel');
  const openSharePointButton = root.querySelector<HTMLButtonElement>(
    '#open-sharepoint-root',
  );
  const sharePointBrowser = root.querySelector<HTMLDivElement>('#sharepoint-browser');
  const sharePointBackButton = root.querySelector<HTMLButtonElement>('#sharepoint-back');
  const sharePointCurrentFolder = root.querySelector<HTMLParagraphElement>(
    '#sharepoint-current-folder',
  );
  const sharePointBreadcrumb = root.querySelector<HTMLElement>('#sharepoint-breadcrumb');
  const sharePointList = root.querySelector<HTMLDivElement>('#sharepoint-list');
  const useSharePointButton = root.querySelector<HTMLButtonElement>(
    '#use-sharepoint-brandbook',
  );
  const sharePointFileName = root.querySelector<HTMLParagraphElement>(
    '#sharepoint-file-name',
  );
  const sourceRadios = root.querySelectorAll<HTMLInputElement>(
    'input[name="brandbook-source"]',
  );
  const stepIndicator = root.querySelector<HTMLParagraphElement>('#step-indicator');
  const stepSubtitle = root.querySelector<HTMLParagraphElement>('#step-subtitle');
  const stepPanels = root.querySelectorAll<HTMLElement>('.step-panel');
  const stepBackButton = root.querySelector<HTMLButtonElement>('#step-back');
  const stepNextButton = root.querySelector<HTMLButtonElement>('#step-next');
  const selectedFileSummary = root.querySelector<HTMLParagraphElement>(
    '#selected-file-summary',
  );
  const backToGeneratorsButton = root.querySelector<HTMLButtonElement>(
    '#back-to-generators',
  );
  const restartFlowButton = root.querySelector<HTMLButtonElement>('#restart-flow');

  if (
    !fileInput ||
    !selectButton ||
    !analyzeButton ||
    !fileNameLabel ||
    !statusMessage ||
    !extractResult ||
    !analysisResult ||
    !generationActions ||
    !localPanel ||
    !sharePointPanel ||
    !openSharePointButton ||
    !sharePointBrowser ||
    !sharePointBackButton ||
    !sharePointCurrentFolder ||
    !sharePointBreadcrumb ||
    !sharePointList ||
    !useSharePointButton ||
    !sharePointFileName ||
    !stepIndicator ||
    !stepSubtitle ||
    !stepBackButton ||
    !stepNextButton ||
    !selectedFileSummary ||
    !backToGeneratorsButton ||
    !restartFlowButton
  ) {
    throw new Error('Brandbook panel markup is incomplete.');
  }

  let selectedFile: File | null = null;
  let breadcrumb: SharePointBreadcrumbItem[] = [];
  let currentItems: SharePointItem[] = [];
  let selectedSharePointId: string | null = null;
  let busy = false;
  let currentStep = 1;

  const STEP_META: Record<number, { label: string; subtitle: string }> = {
    1: {
      label: 'Bron',
      subtitle: 'Kies een bron en selecteer je brandbook.',
    },
    2: {
      label: 'Analyse',
      subtitle: 'Analyseer het geselecteerde brandbook.',
    },
    3: {
      label: 'Genereren',
      subtitle: 'Kies welk ontwerp je wilt maken.',
    },
    4: {
      label: 'Resultaat',
      subtitle: 'Bekijk de status van de laatste actie.',
    },
  };

  const syncAnalyzeEnabled = () => {
    analyzeButton.disabled = busy || !selectedFile;
  };

  const syncStepNav = () => {
    stepBackButton.hidden = currentStep <= 1;
    stepNextButton.hidden = currentStep >= 4;

    if (currentStep === 1) {
      stepNextButton.disabled = busy || !selectedFile;
      stepNextButton.textContent = 'Volgende';
    } else if (currentStep === 2) {
      stepNextButton.disabled = busy || !getLastBrandAnalysis();
      stepNextButton.textContent = 'Naar genereren';
    } else if (currentStep === 3) {
      stepNextButton.hidden = true;
    }
  };

  let goToStep: (step: number) => void = () => undefined;

  const syncSharePointActionButtons = () => {
    openSharePointButton.disabled = busy;
    sharePointBackButton.disabled = busy;
    useSharePointButton.disabled = busy || !selectedSharePointId;
    const navButtons = sharePointBrowser.querySelectorAll<HTMLButtonElement>(
      'button[data-sp-nav], button[data-sp-crumb]',
    );
    for (const button of Array.from(navButtons)) {
      button.disabled = busy;
    }
    syncStepNav();
  };

  const setPanelBusy = (nextBusy: boolean) => {
    busy = nextBusy;
    syncAnalyzeEnabled();
    syncSharePointActionButtons();
    selectButton.disabled = nextBusy;
    stepBackButton.disabled = nextBusy;
    stepNextButton.disabled = nextBusy;
    backToGeneratorsButton.disabled = nextBusy;
    restartFlowButton.disabled = nextBusy;
    for (const radio of Array.from(sourceRadios)) {
      radio.disabled = nextBusy;
    }
    syncStepNav();
  };

  const clearSharePointNavigation = () => {
    breadcrumb = [];
    currentItems = [];
    selectedSharePointId = null;
    sharePointBrowser.hidden = true;
    sharePointBackButton.hidden = true;
    sharePointCurrentFolder.textContent = '';
    sharePointBreadcrumb.innerHTML = '';
    sharePointList.innerHTML = '';
    useSharePointButton.hidden = true;
    useSharePointButton.disabled = true;
    sharePointFileName.hidden = true;
    sharePointFileName.textContent = '';
    sharePointFileName.classList.remove('file-name--selected');
  };

  const generation = initGenerationUi({
    mount: generationActions,
    statusMessage,
    setStatus: (text, tone) => setStatus(statusMessage, text, tone),
    onBusyChange: setPanelBusy,
    onGenerationFinished: () => {
      goToStep(4);
    },
  });
  generation.hide();

  const socialSettings = step2Panel
    ? createSocialMediaSettings(step2Panel)
    : null;

  goToStep = (step: number) => {
    currentStep = Math.min(4, Math.max(1, step));
    const meta = STEP_META[currentStep];
    stepIndicator.textContent = `Stap ${currentStep} van 4 · ${meta.label}`;
    stepSubtitle.textContent = meta.subtitle;

    for (const panel of Array.from(stepPanels)) {
      const panelStep = Number.parseInt(panel.dataset.step ?? '', 10);
      panel.hidden = panelStep !== currentStep;
    }

    if (currentStep === 2 && selectedFile) {
      selectedFileSummary.textContent = selectedFile.name;
      selectedFileSummary.hidden = false;
    }

    if (currentStep === 3) {
      generation.show();
    } else {
      generation.hide();
    }

    syncStepNav();
  };

  const resetSessionUi = () => {
    clearStatus(statusMessage);
    hideElement(extractResult);
    hideElement(analysisResult);
    socialSettings?.hide();
    socialSettings?.reset();
    clearBrandbookSession();
    generation.hide();
    selectedFile = null;
    syncAnalyzeEnabled();
    syncStepNav();
  };

  const setSource = (next: BrandbookSource) => {
    localPanel.hidden = next !== 'local';
    sharePointPanel.hidden = next !== 'sharepoint';
    resetSessionUi();
    fileInput.value = '';
    clearSharePointNavigation();

    if (next === 'local') {
      fileNameLabel.textContent = 'Nog geen bestand geselecteerd';
      fileNameLabel.classList.remove('file-name--selected');
    }
  };

  for (const radio of Array.from(sourceRadios)) {
    radio.addEventListener('change', () => {
      if (!radio.checked) {
        return;
      }
      setSource(radio.value === 'sharepoint' ? 'sharepoint' : 'local');
    });
  }

  selectButton.addEventListener('click', () => {
    fileInput.click();
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0] ?? null;
    resetSessionUi();

    if (!file) {
      fileNameLabel.textContent = 'Nog geen bestand geselecteerd';
      fileNameLabel.classList.remove('file-name--selected');
      syncStepNav();
      return;
    }

    selectedFile = file;
    fileNameLabel.textContent = file.name;
    fileNameLabel.classList.add('file-name--selected');
    syncAnalyzeEnabled();
    syncStepNav();

    postToPlugin({
      type: 'BRANDBOOK_SELECTED',
      fileName: file.name,
    });
  });

  stepBackButton.addEventListener('click', () => {
    if (busy || currentStep <= 1) {
      return;
    }
    goToStep(currentStep - 1);
  });

  stepNextButton.addEventListener('click', () => {
    if (busy) {
      return;
    }
    if (currentStep === 1) {
      if (!selectedFile) {
        setStatus(statusMessage, 'Selecteer eerst een brandbook.', 'warning');
        return;
      }
      goToStep(2);
      return;
    }
    if (currentStep === 2) {
      if (!getLastBrandAnalysis()) {
        setStatus(
          statusMessage,
          'Voer eerst “Brandbook analyseren” uit.',
          'warning',
        );
        return;
      }
      if (socialSettings) {
        setSocialMediaSettings(socialSettings.readSettings());
      }
      goToStep(3);
      return;
    }
  });

  backToGeneratorsButton.addEventListener('click', () => {
    if (!busy) {
      goToStep(3);
    }
  });

  restartFlowButton.addEventListener('click', () => {
    if (busy) {
      return;
    }
    setSource('local');
    for (const radio of Array.from(sourceRadios)) {
      radio.checked = radio.value === 'local';
    }
    goToStep(1);
  });

  const renderBrowser = () => {
    const current = breadcrumb[breadcrumb.length - 1];
    sharePointBrowser.hidden = breadcrumb.length === 0;
    sharePointBackButton.hidden = breadcrumb.length <= 1;
    sharePointCurrentFolder.textContent = current?.name ?? '';

    sharePointBreadcrumb.innerHTML = breadcrumb
      .map(
        (crumb, index) => `
        <button
          type="button"
          class="sharepoint-breadcrumb__item"
          data-sp-crumb="${index}"
          ${index === breadcrumb.length - 1 ? 'aria-current="page"' : ''}
        >${escapeHtml(crumb.name)}</button>
      `,
      )
      .join('<span class="sharepoint-breadcrumb__sep" aria-hidden="true">→</span>');

    for (const button of Array.from(
      sharePointBreadcrumb.querySelectorAll<HTMLButtonElement>('[data-sp-crumb]'),
    )) {
      button.addEventListener('click', () => {
        if (busy) {
          return;
        }
        const index = Number.parseInt(button.dataset.spCrumb ?? '', 10);
        if (!Number.isFinite(index) || index >= breadcrumb.length - 1) {
          return;
        }
        const nextTrail = truncateBreadcrumb(breadcrumb, index);
        void loadSharePointFolder({
          folderId: nextTrail[nextTrail.length - 1]?.id,
          replaceTrail: nextTrail,
        });
      });
    }

    if (currentItems.length === 0) {
      sharePointList.innerHTML =
        '<p class="sharepoint-empty">Deze map bevat geen submappen of PDF-bestanden.</p>';
    } else {
      sharePointList.innerHTML = currentItems
        .map((item) => {
          const selected =
            item.type === 'pdf' && item.id === selectedSharePointId
              ? ' sharepoint-item--selected'
              : '';
          const meta =
            item.type === 'pdf'
              ? `${formatDate(item.lastModifiedDateTime)} · ${formatBytes(item.size)}`
              : formatDate(item.lastModifiedDateTime);
          const icon = item.type === 'folder' ? 'Map' : 'PDF';
          return `
            <button
              type="button"
              class="sharepoint-item sharepoint-item--${item.type}${selected}"
              data-sp-nav="${escapeHtml(item.id)}"
              data-sp-type="${item.type}"
            >
              <span class="sharepoint-item__kind">${icon}</span>
              <span class="sharepoint-item__body">
                <span class="sharepoint-item__name">${escapeHtml(item.name)}</span>
                <span class="sharepoint-item__meta">${escapeHtml(meta)}</span>
              </span>
            </button>
          `;
        })
        .join('');
    }

    for (const button of Array.from(
      sharePointList.querySelectorAll<HTMLButtonElement>('[data-sp-nav]'),
    )) {
      button.addEventListener('click', () => {
        if (busy) {
          return;
        }
        const id = button.dataset.spNav;
        const type = button.dataset.spType;
        if (!id || !type) {
          return;
        }
        const item = currentItems.find((entry) => entry.id === id);
        if (!item) {
          return;
        }

        if (item.type === 'folder') {
          void loadSharePointFolder({
            folderId: item.id,
            appendCrumb: { id: item.id, name: item.name },
          });
          return;
        }

        selectedSharePointId = item.id;
        selectedFile = null;
        syncAnalyzeEnabled();
        hideElement(extractResult);
        hideElement(analysisResult);
        generation.hide();
        clearBrandbookSession();
        sharePointFileName.hidden = true;
        useSharePointButton.hidden = false;
        useSharePointButton.disabled = busy;
        renderBrowser();
      });
    }

    syncSharePointActionButtons();
  };

  const loadSharePointFolder = async (options: {
    folderId?: string;
    appendCrumb?: SharePointBreadcrumbItem;
    replaceTrail?: SharePointBreadcrumbItem[];
  }): Promise<void> => {
    setPanelBusy(true);
    setStatus(statusMessage, 'Mapinhoud wordt opgehaald…', 'info');
    selectedSharePointId = null;
    useSharePointButton.hidden = true;
    useSharePointButton.disabled = true;
    sharePointFileName.hidden = true;
    selectedFile = null;
    syncAnalyzeEnabled();
    hideElement(extractResult);
    hideElement(analysisResult);
    generation.hide();
    clearBrandbookSession();

    try {
      const listing = await listSharePointItems(options.folderId);
      currentItems = listing.items;

      if (options.replaceTrail) {
        breadcrumb = options.replaceTrail;
      } else if (options.appendCrumb) {
        breadcrumb = pushBreadcrumb(breadcrumb, options.appendCrumb);
      } else {
        breadcrumb = createRootBreadcrumb(listing.folder);
      }

      // Keep breadcrumb names in sync with server for the current folder.
      const last = breadcrumb[breadcrumb.length - 1];
      if (last && last.id === listing.folder.id) {
        last.name = listing.folder.name;
      }

      renderBrowser();
      clearStatus(statusMessage);
    } catch (error) {
      const message =
        error instanceof SharePointRequestError
          ? error.message
          : 'De SharePoint-mapinhoud kon niet worden opgehaald. Probeer het opnieuw.';
      setStatus(statusMessage, message, 'error');
    } finally {
      setPanelBusy(false);
      renderBrowser();
    }
  };

  openSharePointButton.addEventListener('click', () => {
    if (busy) {
      return;
    }
    void loadSharePointFolder({});
  });

  sharePointBackButton.addEventListener('click', () => {
    if (busy || breadcrumb.length <= 1) {
      return;
    }
    const nextTrail = popBreadcrumb(breadcrumb);
    const parent = nextTrail[nextTrail.length - 1];
    void loadSharePointFolder({
      folderId: parent?.id,
      replaceTrail: nextTrail,
    });
  });

  useSharePointButton.addEventListener('click', () => {
    if (busy || !selectedSharePointId) {
      return;
    }
    void handleUseSharePointBrandbook({
      selectedSharePointId,
      sharePointFileName,
      statusMessage,
      extractResult,
      analysisResult,
      generation,
      setPanelBusy,
      setSelectedFile: (file) => {
        selectedFile = file;
        syncAnalyzeEnabled();
        syncStepNav();
      },
    });
  });

  analyzeButton.addEventListener('click', () => {
    if (busy || !selectedFile) {
      return;
    }
    void handleAnalyze({
      selectedFile,
      statusMessage,
      extractResult,
      analysisResult,
      generation,
      setPanelBusy,
      onAnalysisSuccess: () => {
        socialSettings?.show();
        syncStepNav();
      },
      onAnalysisFailed: () => {
        socialSettings?.hide();
        syncStepNav();
      },
    });
  });

  goToStep(1);
}

async function handleUseSharePointBrandbook(options: {
  selectedSharePointId: string;
  sharePointFileName: HTMLParagraphElement;
  statusMessage: HTMLParagraphElement;
  extractResult: HTMLDivElement;
  analysisResult: HTMLDivElement;
  generation: { show: () => void; hide: () => void };
  setPanelBusy: (busy: boolean) => void;
  setSelectedFile: (file: File | null) => void;
}): Promise<void> {
  const fileId = options.selectedSharePointId;
  options.setSelectedFile(null);
  hideElement(options.analysisResult);
  options.generation.hide();
  setLastBrandAnalysis(null);
  options.setPanelBusy(true);
  setStatus(options.statusMessage, 'Brandbook wordt gedownload…', 'info');

  try {
    const file = await downloadSharePointBrandbookFile(fileId);
    options.setSelectedFile(file);

    options.sharePointFileName.hidden = false;
    options.sharePointFileName.textContent = file.name;
    options.sharePointFileName.classList.add('file-name--selected');

    postToPlugin({
      type: 'BRANDBOOK_SELECTED',
      fileName: file.name,
    });

    setStatus(options.statusMessage, 'PDF wordt uitgelezen…', 'info');
    const extract = await extractTextFromPdf(file);
    setLastBrandbookExtract(extract);

    postToPlugin({
      type: 'BRANDBOOK_EXTRACTED',
      summary: {
        fileName: extract.fileName,
        pageCount: extract.pageCount,
        characterCount: extract.characterCount,
        hasText: extract.hasText,
      },
    });

    if (!extract.hasText) {
      setStatus(options.statusMessage, OCR_NOTICE, 'warning');
      renderExtractSummary(options.extractResult, extract, {
        includePreview: false,
      });
      return;
    }

    renderExtractSummary(options.extractResult, extract, {
      includePreview: true,
    });
    setStatus(
      options.statusMessage,
      'Brandbook geladen. Klik op “Brandbook analyseren” om verder te gaan.',
      'success',
    );
  } catch (error) {
    options.setSelectedFile(null);
    hideElement(options.extractResult);
    const message = toSharePointLoadError(error, 'brandbook.pdf');
    setStatus(options.statusMessage, message, 'error');

    if (error instanceof PdfReadError) {
      postToPlugin({
        type: 'BRANDBOOK_EXTRACT_FAILED',
        fileName: 'brandbook.pdf',
        error: message,
      });
    }
  } finally {
    options.setPanelBusy(false);
  }
}

function toSharePointLoadError(error: unknown, fileName: string): string {
  if (
    error instanceof SharePointRequestError ||
    error instanceof PdfReadError
  ) {
    return error.message;
  }
  console.log(`SharePoint brandbook load failed for ${fileName}`);
  return 'Het brandbook kon niet worden geladen. Probeer het opnieuw.';
}

async function handleAnalyze(options: {
  selectedFile: File | null;
  statusMessage: HTMLParagraphElement;
  extractResult: HTMLDivElement;
  analysisResult: HTMLDivElement;
  generation: { show: () => void; hide: () => void };
  setPanelBusy: (busy: boolean) => void;
  onAnalysisSuccess?: () => void;
  onAnalysisFailed?: () => void;
}): Promise<void> {
  const {
    selectedFile,
    statusMessage,
    extractResult,
    analysisResult,
    generation,
    setPanelBusy,
  } = options;

  if (!selectedFile) {
    return;
  }

  setPanelBusy(true);
  hideElement(extractResult);
  hideElement(analysisResult);
  generation.hide();
  setLastBrandAnalysis(null);
  setStatus(statusMessage, 'PDF wordt uitgelezen…', 'info');

  try {
    const extract = await extractTextFromPdf(selectedFile);
    setLastBrandbookExtract(extract);

    postToPlugin({
      type: 'BRANDBOOK_EXTRACTED',
      summary: {
        fileName: extract.fileName,
        pageCount: extract.pageCount,
        characterCount: extract.characterCount,
        hasText: extract.hasText,
      },
    });

    if (!extract.hasText && extract.pageImages.length === 0) {
      setStatus(statusMessage, OCR_NOTICE, 'warning');
      renderExtractSummary(extractResult, extract, { includePreview: false });
      return;
    }

    renderExtractSummary(extractResult, extract, {
      includePreview: extract.hasText,
    });

    if (!extract.hasText) {
      setStatus(
        statusMessage,
        `${OCR_NOTICE} Huisstijl wordt visueel geanalyseerd… Dit kan enkele minuten duren.`,
        'info',
      );
    } else {
      setStatus(
        statusMessage,
        `Huisstijl wordt geanalyseerd (${extract.pageImages.length} pagina-afbeeldingen + tekst)… Dit kan enkele minuten duren.`,
        'info',
      );
    }

    const analysis = await requestBrandbookAnalysis({
      fileName: extract.fileName,
      pageCount: extract.pageCount,
      text: extract.text,
      pageImages: extract.pageImages.map((image) => ({
        pageNumber: image.pageNumber,
        mediaType: image.mediaType,
        data: image.data,
      })),
    });

    setLastBrandAnalysis(analysis);
    renderAnalysisOverview(analysisResult, analysis);
    setStatus(statusMessage, 'Huisstijlanalyse voltooid. Ga verder naar genereren.', 'success');

    postToPlugin({
      type: 'BRANDBOOK_ANALYZED',
      brandName: analysis.brandName,
    });
    options.onAnalysisSuccess?.();
  } catch (error) {
    setLastBrandAnalysis(null);
    generation.hide();
    options.onAnalysisFailed?.();

    const message = toUserFacingError(error, selectedFile.name);
    setStatus(statusMessage, message, 'error');

    if (error instanceof PdfReadError) {
      hideElement(extractResult);
      hideElement(analysisResult);
      postToPlugin({
        type: 'BRANDBOOK_EXTRACT_FAILED',
        fileName: selectedFile.name,
        error: message,
      });
    } else {
      postToPlugin({
        type: 'BRANDBOOK_ANALYZE_FAILED',
        fileName: selectedFile.name,
        error: message,
      });
    }
  } finally {
    setPanelBusy(false);
  }
}

function toUserFacingError(error: unknown, fileName: string): string {
  if (
    error instanceof PdfReadError ||
    error instanceof BrandAnalysisRequestError
  ) {
    return error.message;
  }

  console.log(`Analysis failed for ${fileName}`);
  return 'Er ging iets mis tijdens de analyse. Probeer het opnieuw.';
}

function renderExtractSummary(
  container: HTMLDivElement,
  extract: BrandbookPdfExtract,
  options: { includePreview: boolean },
): void {
  const previewBlock = options.includePreview
    ? `
      <div class="extract-result__block">
        <h3 class="extract-result__label">Tekstpreview</h3>
        <pre class="extract-result__preview">${escapeHtml(extract.preview)}${
          extract.characterCount > extract.preview.length ? '…' : ''
        }</pre>
      </div>
    `
    : '';

  container.innerHTML = `
    <div class="extract-result__stats">
      <div class="stat">
        <span class="stat__label">Pagina's</span>
        <span class="stat__value">${extract.pageCount}</span>
      </div>
      <div class="stat">
        <span class="stat__label">Tekens</span>
        <span class="stat__value">${formatNumber(extract.characterCount)}</span>
      </div>
      <div class="stat">
        <span class="stat__label">Visuele pagina's</span>
        <span class="stat__value">${extract.pageImages.length}</span>
      </div>
    </div>
    ${previewBlock}
  `;
  container.hidden = false;
}

function postToPlugin(message: UiToPluginMessage): void {
  parent.postMessage({ pluginMessage: message }, '*');
}

function setStatus(
  element: HTMLParagraphElement,
  text: string,
  tone: 'info' | 'success' | 'warning' | 'error',
): void {
  element.hidden = false;
  element.textContent = text;
  element.className = `status status--${tone}`;
}

function clearStatus(element: HTMLParagraphElement): void {
  element.hidden = true;
  element.textContent = '';
  element.className = 'status';
}

function hideElement(element: HTMLElement): void {
  element.hidden = true;
  element.innerHTML = '';
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('nl-NL').format(value);
}

function formatBytes(value: number): string {
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  if (!value) {
    return 'Onbekende datum';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Onbekende datum';
  }
  return new Intl.DateTimeFormat('nl-NL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
