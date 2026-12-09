import { Router } from 'express';
import {
  exportDues,
  exportMonthlyCollection,
  exportPayments,
  exportStudents,
} from '../controllers/import.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/students', exportStudents);
router.get('/payments', exportPayments);
router.get('/dues', exportDues);
router.get('/monthly-collection', exportMonthlyCollection);

export default router;
