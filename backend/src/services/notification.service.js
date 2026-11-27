import { Notification } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta } from '../utils/pagination.js';

export async function listNotifications(userId, { page, limit, unreadOnly }) {
  const filter = { recipient: userId };
  if (unreadOnly) filter.read = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('ticket', 'ticketNumber title'),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipient: userId, read: false }),
  ]);

  return { items, meta: { ...buildPaginationMeta({ page, limit, total }), unreadCount } };
}

export async function markAsRead(userId, id) {
  const notification = await Notification.findOneAndUpdate(
    { _id: id, recipient: userId },
    { $set: { read: true } },
    { returnDocument: 'after' },
  );
  if (!notification) throw ApiError.notFound('Notification not found');
  return notification;
}

export async function markAllAsRead(userId) {
  const result = await Notification.updateMany(
    { recipient: userId, read: false },
    { $set: { read: true } },
  );
  return { updated: result.modifiedCount };
}
