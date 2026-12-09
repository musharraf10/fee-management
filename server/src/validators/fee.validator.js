import { body, param } from 'express-validator';

export const generateFeesValidator = [
  body('feeMonth')
    .notEmpty()
    .withMessage('Fee month is required.')
    .isInt({ min: 1, max: 12 })
    .withMessage('Fee month must be between 1 and 12.')
    .toInt(),
  body('feeYear')
    .notEmpty()
    .withMessage('Fee year is required.')
    .isInt({ min: 2020, max: 2100 })
    .withMessage('Fee year must be between 2020 and 2100.')
    .toInt(),
  body('academicYear')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Academic year cannot exceed 20 characters.'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid due date.'),
  body('feeAmount')
    .optional({ values: 'falsy' })
    .isFloat({ gt: 0 })
    .withMessage('Fee amount must be greater than 0.')
    .toFloat(),
  body('year')
    .optional({ values: 'falsy' })
    .isInt({ min: 1, max: 4 })
    .withMessage('Student year filter must be between 1 and 4.')
    .toInt(),
  body('branch').optional({ values: 'falsy' }).trim().isLength({ max: 30 }),
];

export const updateFeeValidator = [
  param('id').isMongoId().withMessage('Invalid fee record ID.'),
  body('totalFeeAmount')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Total fee amount must be 0 or greater.')
    .toFloat(),
  body('dueDate').optional().isISO8601().withMessage('Invalid due date.'),
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('A reason is required when adjusting a fee record.')
    .isLength({ min: 3, max: 500 })
    .withMessage('Reason must be between 3 and 500 characters.'),
];

export const feeIdValidator = [param('id').isMongoId().withMessage('Invalid fee record ID.')];

export const studentFeeParamValidator = [
  param('studentId').isMongoId().withMessage('Invalid student ID.'),
];
