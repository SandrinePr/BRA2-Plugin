/**
 * Production/team build: plugin for non-developers (no local backend required).
 *
 * Usage (PowerShell):
 *   $env:API_BASE_URL="https://jouw-backend.azurewebsites.net"
 *   npm run build:team
 *
 * Updates manifest.json allowedDomains to match API_BASE_URL, then builds dist/.
 */

import { readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const manifestPath = path.join(root, 'manifest.json');

const apiBaseUrl = (process.env.API_BASE_URL || '').trim().replace(/\/$/, '');

if (!apiBaseUrl) {
  console.error(
    'API_BASE_URL ontbreekt. Zet de URL van de gehoste backend, bijv.:\n' +
      '  $env:API_BASE_URL="https://bra2-api.jullie-domein.nl"\n' +
      '  npm run build:team',
  );
  process.exit(1);
}

if (/localhost|127\.0\.0\.1/i.test(apiBaseUrl)) {
  console.error(
    'build:team is bedoeld voor collega\'s — gebruik een gehoste URL, niet localhost.\n' +
      'Voor lokaal ontwikkelen: npm run build && npm run backend:dev',
  );
  process.exit(1);
}

let origin;
try {
  origin = new URL(apiBaseUrl).origin;
} catch {
  console.error(`Ongeldige API_BASE_URL: ${apiBaseUrl}`);
  process.exit(1);
}

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.networkAccess = manifest.networkAccess ?? {};
manifest.networkAccess.allowedDomains = [origin];
// localhost blijft optioneel voor developers die dezelfde manifest gebruiken:
manifest.networkAccess.devAllowedDomains = ['http://localhost:8787'];

await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`manifest.json → allowedDomains: [${origin}]`);

const result = spawnSync('node', ['scripts/build.mjs'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, API_BASE_URL: apiBaseUrl },
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

console.log('');
console.log('Team-build klaar. Volgende stappen voor collega\'s:');
console.log('  1. Publiceer de plugin in jullie Figma-organisatie (één keer door IT/dev).');
console.log('  2. Collega\'s openen de plugin via Plugins — geen npm, geen lokale server.');
console.log(`  3. Backend draait op: ${origin}`);
