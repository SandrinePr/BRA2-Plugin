import * as esbuild from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distDir = path.join(root, 'dist');
const watch = process.argv.includes('--watch');

/**
 * Build-time API base URL for the plugin UI.
 * Development default: http://localhost:8787
 * Production example (PowerShell):
 *   $env:API_BASE_URL="https://api.example.com"; npm run build
 * Also add the production origin to manifest.json networkAccess.allowedDomains.
 */
const apiBaseUrl = (process.env.API_BASE_URL || 'http://localhost:8787').replace(
  /\/$/,
  '',
);

/**
 * Inline the local pdf.js worker as a blob URL (no CDN).
 * Required: pdf.js 6 FakeWorker does `import(workerSrc)`; empty workerSrc breaks parsing.
 * The worker is base64-decoded at runtime into a Blob URL assigned to
 * globalThis.__PDFJS_WORKER_SRC__ before the UI bundle runs.
 * Safe inside Figma: the whole ui.js (including this banner) is later
 * base64-injected into ui.html, so worker backticks never hit document.write.
 */
async function createPdfWorkerBanner() {
  const workerPath = path.join(
    root,
    'node_modules/pdfjs-dist/build/pdf.worker.min.mjs',
  );
  const workerBytes = await readFile(workerPath);
  const encoded = workerBytes.toString('base64');
  return [
    '(function () {',
    `  var encoded = "${encoded}";`,
    '  var binary = atob(encoded);',
    '  var bytes = new Uint8Array(binary.length);',
    '  for (var i = 0; i < binary.length; i++) {',
    '    bytes[i] = binary.charCodeAt(i);',
    '  }',
    '  var code = new TextDecoder("utf-8").decode(bytes);',
    '  var blob = new Blob([code], { type: "text/javascript" });',
    '  globalThis.__PDFJS_WORKER_SRC__ = URL.createObjectURL(blob);',
    '})();',
    '',
  ].join('\n');
}

async function ensureDist() {
  await mkdir(distDir, { recursive: true });
}

function defineEnv() {
  return {
    __API_BASE_URL__: JSON.stringify(apiBaseUrl),
  };
}

async function uiBuildOptions() {
  const banner = await createPdfWorkerBanner();
  return {
    entryPoints: [path.join(root, 'src/ui/main.ts')],
    bundle: true,
    outfile: path.join(distDir, 'ui.js'),
    target: 'es2017',
    format: 'iife',
    logLevel: 'info',
    define: defineEnv(),
    banner: { js: banner },
    // Fewer template literals in output → safer if anything is ever inlined raw.
    supported: {
      'template-literal': false,
    },
  };
}

function pluginBuildOptions() {
  return {
    entryPoints: [path.join(root, 'src/plugin/code.ts')],
    bundle: true,
    outfile: path.join(distDir, 'code.js'),
    target: 'es2017',
    format: 'iife',
    logLevel: 'info',
  };
}

/**
 * Figma loads ui.html via a data-URL bootstrap that effectively does
 * document.write(`…html…`). Raw backticks / ${} inside an inline <script>
 * break that wrapper with: "missing ) after argument list".
 *
 * Encode the bundle as base64 and decode+eval from a bootstrap that uses
 * only double-quoted strings (safe inside Figma's template literal).
 */
function createSafeInlineScript(jsSource) {
  const encoded = Buffer.from(jsSource, 'utf8').toString('base64');
  return `<script>
(function () {
  var encoded = "${encoded}";
  var binary = atob(encoded);
  var bytes = new Uint8Array(binary.length);
  for (var i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  var code = new TextDecoder("utf-8").decode(bytes);
  (0, eval)(code);
})();
</script>`;
}

function escapeCssForStyleTag(cssSource) {
  // Prevent premature </style> termination inside the style element.
  return cssSource.replace(/<\/style/gi, '<\\/style');
}

function assertHtmlSafeForFigmaWrite(html) {
  if (html.includes('`')) {
    throw new Error(
      'dist/ui.html contains backticks; Figma document.write(`…`) would break.',
    );
  }
  if (html.includes('${')) {
    throw new Error(
      'dist/ui.html contains `${`; Figma document.write(`…`) would break.',
    );
  }
  // Only the closing tag of our bootstrap script should match.
  const scriptCloses = html.match(/<\/script/gi) || [];
  if (scriptCloses.length !== 1) {
    throw new Error(
      `dist/ui.html has ${scriptCloses.length} </script sequences; expected 1.`,
    );
  }
}

async function buildUiHtml() {
  const [htmlTemplate, css, js] = await Promise.all([
    readFile(path.join(root, 'src/ui/index.html'), 'utf8'),
    readFile(path.join(root, 'src/ui/styles.css'), 'utf8'),
    readFile(path.join(distDir, 'ui.js'), 'utf8'),
  ]);

  const html = htmlTemplate
    .replace(
      '<!-- inject:css -->',
      `<style>\n${escapeCssForStyleTag(css)}\n</style>`,
    )
    .replace('<!-- inject:js -->', createSafeInlineScript(js));

  assertHtmlSafeForFigmaWrite(html);

  if (!html.includes('atob(') || !html.includes('(0, eval)(code)')) {
    throw new Error('dist/ui.html is missing the JS bootstrap entry.');
  }

  if (!js.includes('__PDFJS_WORKER_SRC__')) {
    throw new Error('dist/ui.js is missing the pdf.js worker banner.');
  }

  await writeFile(path.join(distDir, 'ui.html'), html, 'utf8');
}

async function buildOnce() {
  await ensureDist();

  await esbuild.build(pluginBuildOptions());
  await esbuild.build(await uiBuildOptions());
  await buildUiHtml();
  console.log(
    `Build complete → dist/code.js, dist/ui.html (API_BASE_URL=${apiBaseUrl})`,
  );
}

async function buildWatch() {
  await ensureDist();

  const pluginCtx = await esbuild.context(pluginBuildOptions());
  const uiCtx = await esbuild.context({
    ...(await uiBuildOptions()),
    plugins: [
      {
        name: 'rebuild-ui-html',
        setup(build) {
          build.onEnd(async (result) => {
            if (result.errors.length > 0) {
              return;
            }
            await buildUiHtml();
            console.log('UI rebuilt → dist/ui.html');
          });
        },
      },
    ],
  });

  await Promise.all([pluginCtx.watch(), uiCtx.watch()]);
  console.log(`Watching for changes… (API_BASE_URL=${apiBaseUrl})`);
}

if (watch) {
  await buildWatch();
} else {
  await buildOnce();
}
