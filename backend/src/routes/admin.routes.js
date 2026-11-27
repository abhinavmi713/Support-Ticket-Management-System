import { Router } from 'express';
import { z } from 'zod';
import * as admin from '../controllers/admin.controller.js';
import { ROLES } from '../config/constants.js';
import { EVENTS } from '../events/eventTypes.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams, paginationQuery } from '../validators/common.js';
import { listUsersQuery, updateUserSchema } from '../validators/user.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/users', validate({ query: listUsersQuery }), admin.listUsers);
router.get('/users/admins', admin.listAdmins);
router.patch('/users/:id', validate({ params: idParams, body: updateUserSchema }), admin.updateUser);

const activityQuery = z.object({
  ...paginationQuery,
  event: z.enum(Object.values(EVENTS)).optional(),
});
router.get('/activity', validate({ query: activityQuery }), admin.listActivity);

export default router;
