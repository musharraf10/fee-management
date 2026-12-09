import { Router } from 'express';
import {
  createPayment,
  getPaymentById,
  getStudentFinancialStatement,
  listPayments,
  reversePayment,
} from '../controllers/payment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import {
  createPaymentValidator,
  paymentIdValidator,
  reversePaymentValidator,
  studentPaymentParamValidator,
} from '../validators/payment.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', listPayments);
router.get(
  '/student/:studentId',
  studentPaymentParamValidator,
  validateRequest,
  getStudentFinancialStatement
);
router.get('/:id', paymentIdValidator, validateRequest, getPaymentById);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  createPaymentValidator,
  validateRequest,
  createPayment
);
router.post(
  '/:id/reverse',
  authorize(ROLES.ADMIN),
  reversePaymentValidator,
  validateRequest,
  reversePayment
);

export default router;
