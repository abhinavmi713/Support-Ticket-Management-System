import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import ticketRoutes from './ticket.routes.js';
import adminRoutes from './admin.routes.js';
import * as dashboard from '../controllers/dashboard.controller.js';
import * as notifications from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.js';
import { notificationQuery } from '../validators/notification.validator.js';

const router = Router();

router.get('/health', (_req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    data: { status: dbUp ? 'ok' : 'degraded', database: dbUp ? 'connected' : 'disconnected', uptime: process.uptime() },
  });
});

router.use('/auth', authRoutes);
router.use('/tickets', ticketRoutes);
router.use('/admin', adminRoutes);

router.get('/dashboard/stats', authenticate, dashboard.stats);

router.get('/notifications', authenticate, validate({ query: notificationQuery }), notifications.list);
router.patch('/notifications/read-all', authenticate, notifications.markAllRead);
router.patch('/notifications/:id/read', authenticate, validate({ params: idParams }), notifications.markRead);

export default router;
