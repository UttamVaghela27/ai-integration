import express from 'express';
import {
  chatWithModel,
  getProviderModels,
  getSuggestedModels,
  listAiProviders,
} from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/providers', listAiProviders);
router.get('/models/:provider', getProviderModels);
router.get('/suggested/:provider', getSuggestedModels);
router.post('/chat', chatWithModel);

export default router;
