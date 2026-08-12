import { Router } from 'express';
import { analyzeBrandbookController } from '../controllers/analyze-brandbook-controller.js';

export const analyzeBrandbookRouter = Router();

analyzeBrandbookRouter.post('/', (req, res) => {
  void analyzeBrandbookController(req, res);
});
