import { Router } from 'express';
import {
  generateFees,
  getFeeById,
  getStudentFees,
  listFees,
  updateFeeRecord,
} from '../controllers/fee.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import {
  feeIdValidator,
  generateFeesValidator,
  studentFeeParamValidator,
  updateFeeValidator,
} from '../validators/fee.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', listFees);
router.get('/student/:studentId', studentFeeParamValidator, validateRequest, getStudentFees);
router.get('/:id', feeIdValidator, validateRequest, getFeeById);

router.post(
  '/generate',
  authorize(ROLES.ADMIN),
  generateFeesValidator,
  validateRequest,
  generateFees
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  updateFeeValidator,
  validateRequest,
  updateFeeRecord
);

export default router;
