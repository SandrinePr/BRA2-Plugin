import { initBrandbookPanel } from '../features/brandbook/brandbook-panel';

/**
 * UI entry point (runs inside the plugin iframe).
 */

const app = document.getElementById('app');

if (!app) {
  throw new Error('Missing #app root element.');
}

initBrandbookPanel(app);
