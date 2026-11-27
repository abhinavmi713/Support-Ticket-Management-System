import { Comment, Ticket } from '../models/index.js';
import { TICKET_STATUS } from '../config/constants.js';
import { EVENTS, eventBus } from '../events/index.js';
import { ApiError } from '../utils/ApiError.js';
import { findAccessibleTicket, toEventTicket } from './ticket.service.js';

export async function listComments(ticketId, user) {
  const ticket = await findAccessibleTicket(ticketId, user);
  return Comment.find({ ticket: ticket._id })
    .sort({ createdAt: 1 })
    .populate('author', 'name role');
}

export async function addComment(ticketId, { body }, user) {
  const ticket = await findAccessibleTicket(ticketId, user);

  if (ticket.status === TICKET_STATUS.CLOSED) {
    throw ApiError.conflict('Comments cannot be added to a closed ticket');
  }

  const comment = await Comment.create({ ticket: ticket._id, author: user._id, body });
  await Ticket.updateOne({ _id: ticket._id }, { $inc: { commentCount: 1 } });

  eventBus.publish(EVENTS.COMMENT_ADDED, {
    ticket: toEventTicket(ticket),
    actor: user,
    comment: { _id: comment._id, body: comment.body },
  });

  return comment.populate('author', 'name role');
}
