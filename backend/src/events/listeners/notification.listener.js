import { Notification, User } from '../../models/index.js';
import { ROLES } from '../../config/constants.js';
import { sendEmail } from '../../services/email.service.js';
import { humanize } from '../../utils/format.js';
import { logger } from '../../utils/logger.js';
import { EVENTS } from '../eventTypes.js';

const sameId = (a, b) => a != null && b != null && String(a) === String(b);

async function activeAdmins() {
  return User.find({ role: ROLES.ADMIN, isActive: true }).select('name email').lean();
}

async function usersByIds(ids) {
  const unique = [...new Set(ids.filter(Boolean).map(String))];
  if (unique.length === 0) return [];
  return User.find({ _id: { $in: unique }, isActive: true }).select('name email').lean();
}

async function notify(recipients, { actor, ticket, type, title, message, email = true }) {
  const targets = recipients.filter((user) => !sameId(user._id, actor?._id));
  if (targets.length === 0) return;

  await Notification.insertMany(
    targets.map((user) => ({
      recipient: user._id,
      ticket: type === EVENTS.TICKET_DELETED ? null : ticket._id,
      type,
      title,
      message,
    })),
  );

  if (!email) return;
  const results = await Promise.allSettled(
    targets.map((user) =>
      sendEmail({ to: user.email, subject: `[${ticket.ticketNumber}] ${title}`, heading: title, body: message, ticket }),
    ),
  );
  results
    .filter((result) => result.status === 'rejected')
    .forEach((result) => logger.warn(`Email delivery failed: ${result.reason?.message}`));
}

const handlers = {
  async [EVENTS.TICKET_CREATED]({ ticket, actor }) {
    await notify(await activeAdmins(), {
      actor,
      ticket,
      type: EVENTS.TICKET_CREATED,
      title: 'New ticket submitted',
      message: `${actor.name} submitted a new ${humanize(ticket.priority)} priority ticket.`,
    });
  },

  async [EVENTS.TICKET_UPDATED]({ ticket, actor, changes }) {
    const recipientIds = sameId(actor._id, ticket.createdBy) ? [ticket.assignedTo] : [ticket.createdBy];
    await notify(await usersByIds(recipientIds), {
      actor,
      ticket,
      type: EVENTS.TICKET_UPDATED,
      title: 'Ticket updated',
      message: `${actor.name} updated ${Object.keys(changes).map(humanize).join(', ')}.`,
      email: false,
    });
  },

  async [EVENTS.TICKET_STATUS_CHANGED]({ ticket, actor, from, to }) {
    if (to === 'resolved') return;
    await notify(await usersByIds([ticket.createdBy]), {
      actor,
      ticket,
      type: EVENTS.TICKET_STATUS_CHANGED,
      title: `Ticket status changed to ${humanize(to)}`,
      message: `${actor.name} changed the status of your ticket from ${humanize(from)} to ${humanize(to)}.`,
    });
  },

  async [EVENTS.TICKET_RESOLVED]({ ticket, actor }) {
    await notify(await usersByIds([ticket.createdBy]), {
      actor,
      ticket,
      type: EVENTS.TICKET_RESOLVED,
      title: 'Your ticket has been resolved',
      message: `${actor.name} marked your ticket as resolved. Reply with a comment if the issue persists.`,
    });
  },

  async [EVENTS.TICKET_ASSIGNED]({ ticket, actor, assignee }) {
    if (!assignee) return;
    await notify(await usersByIds([assignee._id]), {
      actor,
      ticket,
      type: EVENTS.TICKET_ASSIGNED,
      title: 'Ticket assigned to you',
      message: `${actor.name} assigned this ticket to you.`,
    });
  },

  async [EVENTS.TICKET_DELETED]({ ticket, actor }) {
    await notify(await usersByIds([ticket.createdBy]), {
      actor,
      ticket,
      type: EVENTS.TICKET_DELETED,
      title: 'Ticket deleted',
      message: `${actor.name} deleted your ticket ${ticket.ticketNumber}.`,
    });
  },

  async [EVENTS.COMMENT_ADDED]({ ticket, actor, comment }) {
    const authorIsOwner = sameId(actor._id, ticket.createdBy);
    let recipients;
    if (authorIsOwner) {
      recipients = ticket.assignedTo ? await usersByIds([ticket.assignedTo]) : await activeAdmins();
    } else {
      recipients = await usersByIds([ticket.createdBy, ticket.assignedTo]);
    }
    const preview = comment.body.length > 140 ? `${comment.body.slice(0, 140)}...` : comment.body;
    await notify(recipients, {
      actor,
      ticket,
      type: EVENTS.COMMENT_ADDED,
      title: actor.role === ROLES.ADMIN ? 'New response from support' : 'New comment on ticket',
      message: `${actor.name}: "${preview}"`,
    });
  },
};

export function registerNotificationListener(bus) {
  Object.entries(handlers).forEach(([event, handler]) => bus.subscribe(event, handler));
}
