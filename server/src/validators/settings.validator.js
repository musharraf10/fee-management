import { body } from 'express-validator';

export const updateSettingsValidator = [
  body('hostelName')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Hostel name cannot be empty.')
    .isLength({ max: 120 })
    .withMessage('Hostel name cannot exceed 120 characters.'),
  body('defaultMonthlyFee')
    .optional()
    .isFloat({ gt: 0 })
    .withMessage('Default monthly fee must be greater than 0.')
    .toFloat(),
  body('defaultDueDay')
    .optional()
    .isInt({ min: 1, max: 28 })
    .withMessage('Default due day must be between 1 and 28.')
    .toInt(),
  body('currentAcademicYear')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Academic year cannot be empty.')
    .isLength({ max: 20 }),
];
