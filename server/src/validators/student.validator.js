import { body, param } from 'express-validator';
import { STUDENT_STATUS } from '../utils/constants.js';

export const createStudentValidator = [
  body('rollNumber')
    .trim()
    .notEmpty()
    .withMessage('Roll Number is required.')
    .isLength({ max: 30 })
    .withMessage('Roll Number cannot exceed 30 characters.'),
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Student Name is required.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Student Name must be between 2 and 120 characters.'),
  body('year')
    .notEmpty()
    .withMessage('Year is required.')
    .isInt({ min: 1, max: 4 })
    .withMessage('Year must be an integer between 1 and 4.')
    .toInt(),
  body('branch')
    .trim()
    .notEmpty()
    .withMessage('Branch is required.')
    .isLength({ max: 30 })
    .withMessage('Branch cannot exceed 30 characters.'),
  body('status')
    .optional()
    .isIn(Object.values(STUDENT_STATUS))
    .withMessage(`Status must be ${STUDENT_STATUS.ACTIVE} or ${STUDENT_STATUS.INACTIVE}.`),
];

export const updateStudentValidator = [
  param('id').isMongoId().withMessage('Invalid student ID.'),
  body('rollNumber')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Roll Number cannot be empty.')
    .isLength({ max: 30 })
    .withMessage('Roll Number cannot exceed 30 characters.'),
  body('name')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Student Name cannot be empty.')
    .isLength({ min: 2, max: 120 })
    .withMessage('Student Name must be between 2 and 120 characters.'),
  body('year')
    .optional()
    .isInt({ min: 1, max: 4 })
    .withMessage('Year must be an integer between 1 and 4.')
    .toInt(),
  body('branch')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Branch cannot be empty.')
    .isLength({ max: 30 })
    .withMessage('Branch cannot exceed 30 characters.'),
  body('status')
    .optional()
    .isIn(Object.values(STUDENT_STATUS))
    .withMessage(`Status must be ${STUDENT_STATUS.ACTIVE} or ${STUDENT_STATUS.INACTIVE}.`),
];

export const studentIdParamValidator = [
  param('id').isMongoId().withMessage('Invalid student ID.'),
];
