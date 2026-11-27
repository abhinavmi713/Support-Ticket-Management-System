import { ActivityLog } from '../models/index.js';
import { buildPaginationMeta } from '../utils/pagination.js';

export async function listActivity({ page, limit, event }) {
  const filter = event ? { event } : {};
  const [items, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('actor', 'name role'),
    ActivityLog.countDocuments(filter),
  ]);
  return { items, meta: buildPaginationMeta({ page, limit, total }) };
}
