import { Router } from 'express';
import {
  downloadSharePointBrandbookController,
  listSharePointItemsController,
} from '../controllers/sharepoint-controller.js';

export const sharePointRouter = Router();

sharePointRouter.get('/items', (req, res) => {
  void listSharePointItemsController(req, res);
});

sharePointRouter.post('/brandbooks/download', (req, res) => {
  void downloadSharePointBrandbookController(req, res);
});
