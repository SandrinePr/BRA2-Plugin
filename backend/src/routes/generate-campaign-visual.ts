import { Router } from 'express';
import { generateCampaignVisualController } from '../controllers/generate-campaign-visual-controller.js';

export const generateCampaignVisualRouter = Router();

generateCampaignVisualRouter.post('/', (req, res) => {
  void generateCampaignVisualController(req, res);
});
