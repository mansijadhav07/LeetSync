import { Router } from 'express';
import { explain } from '../controllers/ai.controller';
import { requireAuth } from '../middleware/require-auth';

const router = Router();

router.use(requireAuth);
router.post('/explain', explain);

export default router;
