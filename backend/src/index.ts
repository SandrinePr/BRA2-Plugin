import cors from 'cors';
import express from 'express';
import { config, isSharePointConfigured } from './config.js';
import { analyzeBrandbookRouter } from './routes/analyze-brandbook.js';
import { generateBusinessCardRouter } from './routes/generate-business-card.js';
import { generateCampaignVisualRouter } from './routes/generate-campaign-visual.js';
import { generateHomepageConceptRouter } from './routes/generate-homepage-concept.js';
import { generateSocialPostRouter } from './routes/generate-social-post.js';
import { generateWebsiteConceptRouter } from './routes/generate-website-concept.js';
import { sharePointRouter } from './routes/sharepoint.js';

const app = express();

app.use(cors());
// Vision payloads send up to ~18 JPEG page thumbnails as base64.
app.use(express.json({ limit: '15mb' }));

app.get('/health', (_req, res) => {
  res.status(200).json({ ok: true });
});

app.use('/api/analyze-brandbook', analyzeBrandbookRouter);
app.use('/api/generate-homepage-concept', generateHomepageConceptRouter);
app.use('/api/generate-website-concept', generateWebsiteConceptRouter);
app.use('/api/generate-social-post', generateSocialPostRouter);
app.use('/api/generate-campaign-visual', generateCampaignVisualRouter);
app.use('/api/generate-business-card', generateBusinessCardRouter);
app.use('/api/sharepoint', sharePointRouter);

app.listen(config.port, () => {
  console.log(`BRA2 Visual Generator backend listening on http://localhost:${config.port}`);
  if (isSharePointConfigured()) {
    console.log('[SharePoint] Sandbox root configured.', {
      sandboxRootFolderId: config.sharePoint.rootFolderId,
      driveId: config.sharePoint.driveId,
      note: 'List/download alleen binnen deze root. Geen acties buiten de sandbox.',
    });
  } else {
    console.log('[SharePoint] Niet geconfigureerd (lokale PDF blijft beschikbaar).');
  }
});
