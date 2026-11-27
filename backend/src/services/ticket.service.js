import { ActivityLog, Comment, Notification, Ticket, User } from '../models/index.js';
import {
  ROLES,
  STATUS_TRANSITIONS,
  TICKET_STATUS,
  USER_EDITABLE_STATUSES,
} from '../config/constants.js';
import { EVENTS, eventBus } from '../events/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildPaginationMeta, escapeRegex } from '../utils/pagination.js';

const USER_FIELDS = 'name email role';

const isAdmin = (user) => user.role === ROLES.ADMIN;
const idOf = (value) => (value?._id ?? value) || null;
const isOwner = (ticket, user) => String(idOf(ticket.createdBy)) === String(user._id);

/** Plain snapshot of a ticket passed to event listeners. */
export function toEventTicket(ticket) {
  return {
    _id: ticket._id,
    ticketNumber: ticket.ticketNumber,
    title: ticket.title,
    status: ticket.status,
    priority: ticket.priority,
    category: ticket.category,
    createdBy: idOf(ticket.createdBy),
    assignedTo: idOf(ticket.assignedTo),
  };
}

/**
 * Loads a ticket the user is allowed to see. Tickets owned by someone else are
 * reported as "not found" to regular users so ticket ids cannot be probed.
 */
export async function findAccessibleTicket(id, user) {
  const ticket = await Ticket.findById(id);
  if (!ticket || (!isAdmin(user) && !isOwner(ticket, user))) {
    throw ApiError.notFound('Ticket not found');
  }
  return ticket;
}

function buildListFilter(query, user) {
  const filter = {};

  if (isAdmin(user)) {
    if (query.createdBy) filter.createdBy = query.createdBy;
    if (query.assignedTo === 'unassigned') filter.assignedTo = null;
    else if (query.assignedTo === 'me') filter.assignedTo = user._id;
    else if (query.assignedTo) filter.assignedTo = query.assignedTo;
  } else {
    filter.createdBy = user._id;
  }

  if (query.status?.length) filter.status = { $in: query.status };
  if (query.priority?.length) filter.priority = { $in: query.priority };
  if (query.category?.length) filter.category = { $in: query.category };

  if (query.from || query.to) {
    filter.createdAt = {};
    if (query.from) filter.createdAt.$gte = query.from;
    if (query.to) filter.createdAt.$lte = query.to;
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }, { ticketNumber: pattern }];
  }

  return filter;
}

export async function listTickets(query, user) {
  const filter = buildListFilter(query, user);
  const direction = query.order === 'asc' ? 1 : -1;
  const sortField = query.sortBy === 'priority' ? 'priorityRank' : query.sortBy;
  const sort = { [sortField]: direction, _id: direction };

  const [items, total] = await Promise.all([
    Ticket.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .populate('createdBy', USER_FIELDS)
      .populate('assignedTo', USER_FIELDS),
    Ticket.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ page: query.page, limit: query.limit, total }) };
}

export async function createTicket(data, user) {
  const ticket = await Ticket.create({ ...data, createdBy: user._id });
  eventBus.publish(EVENTS.TICKET_CREATED, { ticket: toEventTicket(ticket), actor: user });
  return ticket.populate('createdBy', USER_FIELDS);
}

export async function getTicket(id, user) {
  const ticket = await findAccessibleTicket(id, user);
  return ticket.populate([
    { path: 'createdBy', select: USER_FIELDS },
    { path: 'assignedTo', select: USER_FIELDS },
  ]);
}

export async function updateTicket(id, data, user) {
  const ticket = await findAccessibleTicket(id, user);

  if (!isAdmin(user) && !USER_EDITABLE_STATUSES.includes(ticket.status)) {
    throw ApiError.forbidden('Tickets can only be edited while they are open');
  }
  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw ApiError.conflict('Closed tickets cannot be edited. Reopen the ticket first.');
  }

  const changes = {};
  for (const [field, value] of Object.entries(data)) {
    if (ticket[field] !== value) {
      changes[field] = { from: ticket[field], to: value };
      ticket[field] = value;
    }
  }

  if (Object.keys(changes).length > 0) {
    await ticket.save();
    eventBus.publish(EVENTS.TICKET_UPDATED, { ticket: toEventTicket(ticket), actor: user, changes });
  }

  return getTicket(ticket._id, user);
}

export async function updateStatus(id, status, user) {
  const ticket = await findAccessibleTicket(id, user);
  const from = ticket.status;

  if (from === status) return getTicket(ticket._id, user);
  if (!STATUS_TRANSITIONS[from].includes(status)) {
    throw ApiError.badRequest(`Cannot change status from "${from}" to "${status}"`);
  }

  ticket.status = status;
  await ticket.save();

  const snapshot = toEventTicket(ticket);
  eventBus.publish(EVENTS.TICKET_STATUS_CHANGED, { ticket: snapshot, actor: user, from, to: status });
  if (status === TICKET_STATUS.RESOLVED) {
    eventBus.publish(EVENTS.TICKET_RESOLVED, { ticket: snapshot, actor: user });
  }

  return getTicket(ticket._id, user);
}

export async function assignTicket(id, assignedTo, user) {
  const ticket = await findAccessibleTicket(id, user);

  let assignee = null;
  if (assignedTo) {
    assignee = await User.findOne({ _id: assignedTo, role: ROLES.ADMIN, isActive: true })
      .select('name email')
      .lean();
    if (!assignee) throw ApiError.badRequest('Tickets can only be assigned to an active admin');
  }

  if (String(ticket.assignedTo ?? '') !== String(assignee?._id ?? '')) {
    ticket.assignedTo = assignee?._id ?? null;
    await ticket.save();
    eventBus.publish(EVENTS.TICKET_ASSIGNED, { ticket: toEventTicket(ticket), actor: user, assignee });
  }

  return getTicket(ticket._id, user);
}

export async function deleteTicket(id, user) {
  const ticket = await findAccessibleTicket(id, user);

  if (!isAdmin(user) && !USER_EDITABLE_STATUSES.includes(ticket.status)) {
    throw ApiError.forbidden('Only open tickets can be deleted');
  }

  const snapshot = toEventTicket(ticket);
  await Promise.all([
    Comment.deleteMany({ ticket: ticket._id }),
    Notification.deleteMany({ ticket: ticket._id }),
    ActivityLog.updateMany({ ticket: ticket._id }, { $set: { ticket: null } }),
  ]);
  await ticket.deleteOne();

  eventBus.publish(EVENTS.TICKET_DELETED, { ticket: snapshot, actor: user });
}

export async function getTicketActivity(id, user) {
  const ticket = await findAccessibleTicket(id, user);
  return ActivityLog.find({ ticket: ticket._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate('actor', 'name role');
}
