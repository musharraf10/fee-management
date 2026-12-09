import { Router } from 'express';
import { listDues, listOverdue, listUpcoming } from '../controllers/due.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/', listDues);
router.get('/overdue', listOverdue);
router.get('/upcoming', listUpcoming);

export default router;
