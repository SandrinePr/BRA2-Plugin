import { Router } from 'express';
import { generateBusinessCardController } from '../controllers/generate-business-card-controller.js';

export const generateBusinessCardRouter = Router();

generateBusinessCardRouter.post('/', (req, res) => {
  void generateBusinessCardController(req, res);
});
