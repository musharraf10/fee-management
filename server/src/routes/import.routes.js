import { Router } from 'express';
import {
  confirmImport,
  downloadTemplate,
  getImportHistory,
  previewImport,
} from '../controllers/import.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { authorize } from '../middleware/role.middleware.js';
import { excelUpload } from '../middleware/upload.middleware.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/template', downloadTemplate);
router.post('/preview', excelUpload.single('file'), previewImport);
router.post('/confirm', confirmImport);
router.get('/history', getImportHistory);

export default router;
