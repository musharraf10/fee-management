import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import env from '../config/env.js';
import {
  createUser,
  getMe,
  listUsers,
  login,
  logout,
  updateUserStatus,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import {
  createUserValidator,
  loginValidator,
  updateUserStatusValidator,
} from '../validators/auth.validator.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.nodeEnv === 'test' ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.',
  },
});

router.post('/login', loginLimiter, loginValidator, validateRequest, login);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);

// Admin-only user management (no public registration)
router.get('/users', authenticate, authorize(ROLES.ADMIN), listUsers);
router.post(
  '/users',
  authenticate,
  authorize(ROLES.ADMIN),
  createUserValidator,
  validateRequest,
  createUser
);
router.patch(
  '/users/:id/status',
  authenticate,
  authorize(ROLES.ADMIN),
  updateUserStatusValidator,
  validateRequest,
  updateUserStatus
);

export default router;
