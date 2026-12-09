import { Router } from 'express';
import { param } from 'express-validator';
import { getAuditLogById, listAuditLogs } from '../controllers/auditLog.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

// Strictly read-only, Admin-only, append-only
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', listAuditLogs);
router.get(
  '/:id',
  [param('id').isMongoId().withMessage('Invalid audit log ID.')],
  validateRequest,
  getAuditLogById
);

export default router;
