import { Router } from 'express';
import { generateHomepageConceptController } from '../controllers/generate-homepage-concept-controller.js';

export const generateHomepageConceptRouter = Router();

generateHomepageConceptRouter.post('/', (req, res) => {
  void generateHomepageConceptController(req, res);
});
