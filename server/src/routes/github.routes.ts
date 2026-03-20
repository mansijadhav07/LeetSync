import { Router } from 'express';
import { pushFiles, updateStats } from '../controllers/github.controller';
import { requireAuth } from '../middleware/require-auth';

const router = Router();

router.use(requireAuth);
router.post('/push', pushFiles);
router.post('/update-stats', updateStats);

export default router;
