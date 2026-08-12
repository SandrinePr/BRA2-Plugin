import { Router } from 'express';
import { generateWebsiteConceptController } from '../controllers/generate-website-concept-controller.js';

export const generateWebsiteConceptRouter = Router();

generateWebsiteConceptRouter.post('/', (req, res) => {
  void generateWebsiteConceptController(req, res);
});
