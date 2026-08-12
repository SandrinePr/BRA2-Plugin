import { GlobalWorkerOptions } from 'pdfjs-dist';

declare global {
  // Injected by scripts/build.mjs as a blob: URL to the local pdf.worker.
  // eslint-disable-next-line no-var
  var __PDFJS_WORKER_SRC__: string | undefined;
}

let configured = false;

/**
 * Configure pdf.js with the locally bundled worker (blob URL, no CDN).
 * Required for reliable PDF parsing in the Figma UI iframe.
 */
export function configurePdfjsWorker(): void {
  if (configured) {
    return;
  }

  if (typeof __PDFJS_WORKER_SRC__ === 'string' && __PDFJS_WORKER_SRC__.length > 0) {
    GlobalWorkerOptions.workerSrc = __PDFJS_WORKER_SRC__;
  } else {
    // Last resort: main-thread FakeWorker (less reliable in pdf.js 6+).
    GlobalWorkerOptions.workerSrc = '';
    console.log('[PDF] Worker blob missing; falling back to FakeWorker.');
  }

  configured = true;
}
