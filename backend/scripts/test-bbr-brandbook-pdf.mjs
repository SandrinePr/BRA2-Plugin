/**
 * Targeted live check: download "BBR - Brandbook.pdf" from the sandbox root
 * and verify binary PDF bytes (no secrets logged, read-only).
 *
 * Usage (from repo root):
 *   npm exec --prefix backend -- tsx scripts/test-bbr-brandbook-pdf.mjs
 */
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TARGET_NAME = 'BBR - Brandbook.pdf';

async function main() {
  const { requireSharePointConfig } = await import('../src/config.ts');
  const { listSharePointItems, downloadSharePointBrandbook } = await import(
    '../src/services/sharepoint/index.ts'
  );

  const sharePointConfig = requireSharePointConfig();

  console.log('[test] listing sandbox root…', {
    rootFolderIdPrefix: sharePointConfig.rootFolderId.slice(0, 8),
    step: 'list-root',
  });

  const fileId = await findPdfId(
    sharePointConfig,
    listSharePointItems,
    TARGET_NAME,
  );
  if (!fileId) {
    console.error(`[test] ${TARGET_NAME} not found under sandbox root.`);
    process.exit(1);
  }

  console.log('[test] downloading…', {
    fileName: TARGET_NAME,
    step: 'download',
  });
  const file = await downloadSharePointBrandbook(sharePointConfig, fileId);

  const head = file.bytes.subarray(0, 4);
  const hasMagic =
    head[0] === 0x25 &&
    head[1] === 0x50 &&
    head[2] === 0x44 &&
    head[3] === 0x46;

  console.log('[test] download ok', {
    fileName: file.fileName,
    mimeType: file.mimeType,
    byteLength: file.bytes.byteLength,
    hasPdfMagicHeader: hasMagic,
    step: 'validate-bytes',
  });

  if (!hasMagic) {
    console.error('[test] FAIL: missing %PDF header');
    process.exit(1);
  }

  if (file.bytes.byteLength === 0) {
    console.error('[test] FAIL: empty file');
    process.exit(1);
  }

  const pdfjsUrl = pathToFileURL(
    path.resolve(
      __dirname,
      '../../node_modules/pdfjs-dist/legacy/build/pdf.mjs',
    ),
  ).href;
  const { getDocument } = await import(pdfjsUrl);

  const data = new Uint8Array(file.bytes);
  const loadingTask = getDocument({
    data: data.slice(),
    useSystemFonts: true,
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: true,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  await pdf.cleanup();
  await loadingTask.destroy();

  console.log('[test] pdf.js open ok', {
    fileName: file.fileName,
    pageCount,
    step: 'pdfjs-get-document',
  });
  console.log('[test] PASS');
}

async function findPdfId(sharePointConfig, listSharePointItems, targetName) {
  const queue = [undefined];
  while (queue.length > 0) {
    const folderId = queue.shift();
    const listing = await listSharePointItems(sharePointConfig, folderId);
    for (const item of listing.items) {
      if (item.type === 'pdf' && item.name === targetName) {
        return item.id;
      }
      if (item.type === 'folder') {
        queue.push(item.id);
      }
    }
  }
  return null;
}

main().catch((error) => {
  console.error('[test] FAIL', {
    step: 'unexpected',
    errorName: error instanceof Error ? error.name : 'unknown',
    message: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
