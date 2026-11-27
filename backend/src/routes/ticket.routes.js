import { Router } from 'express';
import * as tickets from '../controllers/ticket.controller.js';
import { ROLES } from '../config/constants.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { createCommentSchema } from '../validators/comment.validator.js';
import {
  assignTicketSchema,
  createTicketSchema,
  listTicketsQuery,
  updateStatusSchema,
  updateTicketSchema,
} from '../validators/ticket.validator.js';

const router = Router();
const adminOnly = authorize(ROLES.ADMIN);

router.use(authenticate);

router
  .route('/')
  .get(validate({ query: listTicketsQuery }), tickets.list)
  .post(validate({ body: createTicketSchema }), tickets.create);

router
  .route('/:id')
  .get(validate({ params: idParams }), tickets.getById)
  .patch(validate({ params: idParams, body: updateTicketSchema }), tickets.update)
  .delete(validate({ params: idParams }), tickets.remove);

router.patch(
  '/:id/status',
  adminOnly,
  validate({ params: idParams, body: updateStatusSchema }),
  tickets.updateStatus,
);
router.patch(
  '/:id/assign',
  adminOnly,
  validate({ params: idParams, body: assignTicketSchema }),
  tickets.assign,
);

router.get('/:id/activity', validate({ params: idParams }), tickets.activity);

router
  .route('/:id/comments')
  .get(validate({ params: idParams }), tickets.listComments)
  .post(validate({ params: idParams, body: createCommentSchema }), tickets.addComment);

export default router;
