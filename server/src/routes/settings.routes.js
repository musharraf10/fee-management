import { Router } from 'express';
import { getSettings, updateSettings } from '../controllers/settings.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { ROLES } from '../utils/constants.js';
import { updateSettingsValidator } from '../validators/settings.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', getSettings);
router.put('/', authorize(ROLES.ADMIN), updateSettingsValidator, validateRequest, updateSettings);

export default router;
