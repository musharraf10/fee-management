import { Router } from 'express';
import {
  createStudent,
  deactivateStudent,
  getStudentById,
  listStudents,
  updateStudent,
} from '../controllers/student.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import {
  createStudentValidator,
  studentIdParamValidator,
  updateStudentValidator,
} from '../validators/student.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', listStudents);
router.get('/:id', studentIdParamValidator, validateRequest, getStudentById);

router.post(
  '/',
  authorize(ROLES.ADMIN),
  createStudentValidator,
  validateRequest,
  createStudent
);
router.put(
  '/:id',
  authorize(ROLES.ADMIN),
  updateStudentValidator,
  validateRequest,
  updateStudent
);
router.patch(
  '/:id/deactivate',
  authorize(ROLES.ADMIN),
  studentIdParamValidator,
  validateRequest,
  deactivateStudent
);

export default router;
