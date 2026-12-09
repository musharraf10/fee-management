import { Router } from 'express';
import { param } from 'express-validator';
import {
  getDailyCollectionReport,
  getDashboardStats,
  getMonthlyCollectionReport,
  getOutstandingReport,
  getPaymentMethodReport,
  getReversedPaymentsReport,
  getStudentReport,
} from '../controllers/report.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();

router.use(authenticate);

router.get('/dashboard', getDashboardStats);
router.get('/daily', getDailyCollectionReport);
router.get('/monthly', getMonthlyCollectionReport);
router.get('/outstanding', getOutstandingReport);
router.get('/overdue', (req, res, next) => {
  req.query.overdueOnly = 'true';
  return getOutstandingReport(req, res, next);
});
router.get('/payment-methods', getPaymentMethodReport);
router.get('/fee-generation', getMonthlyCollectionReport);
router.get('/reversed', getReversedPaymentsReport);
router.get(
  '/student/:studentId',
  [param('studentId').isMongoId().withMessage('Invalid student ID.')],
  validateRequest,
  getStudentReport
);

export default router;
