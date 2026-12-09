import { body, param } from 'express-validator';
import { PAYMENT_METHODS } from '../utils/constants.js';

export const createPaymentValidator = [
  body('feeRecordId').isMongoId().withMessage('Valid fee record ID is required.'),
  body('amount')
    .notEmpty()
    .withMessage('Payment amount is required.')
    .isFloat({ gt: 0 })
    .withMessage('Payment amount must be greater than 0.')
    .toFloat(),
  body('paymentMethod')
    .notEmpty()
    .withMessage('Payment method is required.')
    .isIn(Object.values(PAYMENT_METHODS))
    .withMessage(`Payment method must be one of: ${Object.values(PAYMENT_METHODS).join(', ')}.`),
  body('transactionReference')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 120 })
    .withMessage('Transaction reference cannot exceed 120 characters.'),
  body('paymentDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Invalid payment date.'),
  body('idempotencyKey')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ min: 8, max: 120 })
    .withMessage('Idempotency key must be between 8 and 120 characters.'),
];

export const reversePaymentValidator = [
  param('id').isMongoId().withMessage('Invalid payment ID.'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('A reversal reason is required.')
    .isLength({ min: 3, max: 500 })
    .withMessage('Reversal reason must be between 3 and 500 characters.'),
];

export const paymentIdValidator = [param('id').isMongoId().withMessage('Invalid payment ID.')];

export const studentPaymentParamValidator = [
  param('studentId').isMongoId().withMessage('Invalid student ID.'),
];
