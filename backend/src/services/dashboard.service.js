import mongoose from 'mongoose';
import { ActivityLog, Ticket, User } from '../models/index.js';
import {
  ROLES,
  TICKET_CATEGORY,
  TICKET_PRIORITY,
  TICKET_STATUS,
} from '../config/constants.js';

const TREND_DAYS = 14;

const toCounts = (buckets, keys) => {
  const counts = Object.fromEntries(keys.map((key) => [key, 0]));
  buckets.forEach(({ _id, count }) => {
    if (_id in counts) counts[_id] = count;
  });
  return counts;
};

function buildTrend(buckets) {
  const byDay = new Map(buckets.map(({ _id, count }) => [_id, count]));
  const days = [];
  for (let offset = TREND_DAYS - 1; offset >= 0; offset -= 1) {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() - offset);
    const key = date.toISOString().slice(0, 10);
    days.push({ date: key, count: byDay.get(key) ?? 0 });
  }
  return days;
}

export async function getDashboardStats(user) {
  const admin = user.role === ROLES.ADMIN;
  const match = admin ? {} : { createdBy: new mongoose.Types.ObjectId(String(user._id)) };

  const trendStart = new Date();
  trendStart.setUTCHours(0, 0, 0, 0);
  trendStart.setUTCDate(trendStart.getUTCDate() - (TREND_DAYS - 1));

  const [facets] = await Ticket.aggregate([
    { $match: match },
    {
      $facet: {
        total: [{ $count: 'count' }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        resolution: [
          { $match: { resolvedAt: { $ne: null } } },
          {
            $group: {
              _id: null,
              avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } },
              count: { $sum: 1 },
            },
          },
        ],
        trend: [
          { $match: { createdAt: { $gte: trendStart } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 },
            },
          },
        ],
        unassignedOpen: [
          { $match: { assignedTo: null, status: { $in: ['open', 'in_progress'] } } },
          { $count: 'count' },
        ],
        urgentOpen: [
          { $match: { priority: 'urgent', status: { $in: ['open', 'in_progress'] } } },
          { $count: 'count' },
        ],
      },
    },
  ]);

  const recentTickets = await Ticket.find(match)
    .sort({ updatedAt: -1 })
    .limit(5)
    .populate('createdBy', 'name')
    .populate('assignedTo', 'name');

  const stats = {
    total: facets.total[0]?.count ?? 0,
    byStatus: toCounts(facets.byStatus, Object.values(TICKET_STATUS)),
    byPriority: toCounts(facets.byPriority, Object.values(TICKET_PRIORITY)),
    byCategory: toCounts(facets.byCategory, Object.values(TICKET_CATEGORY)),
    avgResolutionHours: facets.resolution[0]
      ? Math.round((facets.resolution[0].avgMs / 36e5) * 10) / 10
      : null,
    unassignedOpen: facets.unassignedOpen[0]?.count ?? 0,
    urgentOpen: facets.urgentOpen[0]?.count ?? 0,
    trend: buildTrend(facets.trend),
    recentTickets,
  };

  if (admin) {
    const [userCount, recentActivity] = await Promise.all([
      User.countDocuments({ role: ROLES.USER }),
      ActivityLog.find().sort({ createdAt: -1 }).limit(10).populate('actor', 'name role'),
    ]);
    stats.userCount = userCount;
    stats.recentActivity = recentActivity;
  }

  return stats;
}
