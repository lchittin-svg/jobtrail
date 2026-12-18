import { Router } from 'express';
import * as apps from '../controllers/applications.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createApplicationSchema,
  listQuerySchema,
  updateApplicationSchema,
} from '../validators/application.validators.js';

const router = Router();

router.use(requireAuth);

router
  .route('/')
  .get(validate(listQuerySchema, 'query'), apps.listApplications)
  .post(validate(createApplicationSchema), apps.createApplication);

router.get('/stats', apps.getStats);

router
  .route('/:id')
  .get(apps.getApplication)
  .patch(validate(updateApplicationSchema), apps.updateApplication)
  .delete(apps.deleteApplication);

export default router;
