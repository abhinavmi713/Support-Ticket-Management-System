import { ActivityLog } from '../../models/index.js';
import { EVENTS } from '../eventTypes.js';
import { humanize } from '../../utils/format.js';

const describe = {
  [EVENTS.TICKET_CREATED]: ({ ticket }) => `created ticket "${ticket.title}"`,
  [EVENTS.TICKET_UPDATED]: ({ changes }) =>
    `updated ${Object.keys(changes).map(humanize).join(', ')}`,
  [EVENTS.TICKET_STATUS_CHANGED]: ({ from, to }) =>
    `changed status from ${humanize(from)} to ${humanize(to)}`,
  [EVENTS.TICKET_RESOLVED]: () => 'marked the ticket as resolved',
  [EVENTS.TICKET_ASSIGNED]: ({ assignee }) =>
    assignee ? `assigned the ticket to ${assignee.name}` : 'unassigned the ticket',
  [EVENTS.TICKET_DELETED]: ({ ticket }) => `deleted ticket "${ticket.title}"`,
  [EVENTS.COMMENT_ADDED]: ({ actor }) =>
    actor.role === 'admin' ? 'responded to the ticket' : 'added a comment',
};

const metadataFor = (payload) => {
  switch (payload.event) {
    case EVENTS.TICKET_UPDATED:
      return { changes: payload.changes };
    case EVENTS.TICKET_STATUS_CHANGED:
      return { from: payload.from, to: payload.to };
    case EVENTS.TICKET_ASSIGNED:
      return { assigneeId: payload.assignee?._id ?? null, assigneeName: payload.assignee?.name };
    case EVENTS.COMMENT_ADDED:
      return { commentId: payload.comment._id };
    default:
      return {};
  }
};

async function recordActivity(payload) {
  const { ticket, actor, event } = payload;
  await ActivityLog.create({
    event,
    ticket: event === EVENTS.TICKET_DELETED ? null : ticket._id,
    ticketNumber: ticket.ticketNumber,
    actor: actor?._id ?? null,
    message: describe[event](payload),
    metadata: metadataFor(payload),
  });
}

export function registerActivityLogListener(bus) {
  Object.values(EVENTS).forEach((event) => bus.subscribe(event, recordActivity));
}
