import { Ticket, User } from '../models/index.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, escapeRegex } from '../utils/pagination.js';

export async function listUsers(query) {
  const filter = {};
  if (query.role) filter.role = query.role;
  if (query.isActive !== undefined) filter.isActive = query.isActive;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  const ticketCounts = await Ticket.aggregate([
    { $match: { createdBy: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$createdBy', count: { $sum: 1 } } },
  ]);
  const countById = new Map(ticketCounts.map(({ _id, count }) => [String(_id), count]));

  const items = users.map(({ password: _password, __v: _v, ...user }) => ({
    ...user,
    ticketCount: countById.get(String(user._id)) ?? 0,
  }));

  return { items, meta: buildPaginationMeta({ page: query.page, limit: query.limit, total }) };
}

export async function listAdmins() {
  return User.find({ role: ROLES.ADMIN, isActive: true }).select('name email').sort({ name: 1 });
}

export async function updateUser(id, changes, actingUser) {
  if (String(id) === String(actingUser._id)) {
    throw ApiError.badRequest('You cannot change your own role or status');
  }

  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');

  const losingAdmin =
    user.role === ROLES.ADMIN &&
    ((changes.role && changes.role !== ROLES.ADMIN) || changes.isActive === false);
  if (losingAdmin) {
    const otherAdmins = await User.countDocuments({
      _id: { $ne: user._id },
      role: ROLES.ADMIN,
      isActive: true,
    });
    if (otherAdmins === 0) throw ApiError.badRequest('At least one active admin is required');
    await Ticket.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } });
  }

  Object.assign(user, changes);
  await user.save();
  return user.toJSON();
}
