import { Router } from 'express';
import { generateSocialPostController } from '../controllers/generate-social-post-controller.js';

export const generateSocialPostRouter = Router();

generateSocialPostRouter.post('/', (req, res) => {
  void generateSocialPostController(req, res);
});
