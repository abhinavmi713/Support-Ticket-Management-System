import * as ticketService from '../services/ticket.service.js';
import * as commentService from '../services/comment.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await ticketService.listTickets(req.query, req.user);
  sendSuccess(res, items, { meta });
});

export const create = asyncHandler(async (req, res) => {
  const ticket = await ticketService.createTicket(req.body, req.user);
  sendSuccess(res, ticket, { status: 201, message: 'Ticket created' });
});

export const getById = asyncHandler(async (req, res) => {
  sendSuccess(res, await ticketService.getTicket(req.params.id, req.user));
});

export const update = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateTicket(req.params.id, req.body, req.user);
  sendSuccess(res, ticket, { message: 'Ticket updated' });
});

export const updateStatus = asyncHandler(async (req, res) => {
  const ticket = await ticketService.updateStatus(req.params.id, req.body.status, req.user);
  sendSuccess(res, ticket, { message: 'Status updated' });
});

export const assign = asyncHandler(async (req, res) => {
  const ticket = await ticketService.assignTicket(req.params.id, req.body.assignedTo, req.user);
  sendSuccess(res, ticket, { message: 'Assignment updated' });
});

export const remove = asyncHandler(async (req, res) => {
  await ticketService.deleteTicket(req.params.id, req.user);
  res.status(204).end();
});

export const activity = asyncHandler(async (req, res) => {
  sendSuccess(res, await ticketService.getTicketActivity(req.params.id, req.user));
});

export const listComments = asyncHandler(async (req, res) => {
  sendSuccess(res, await commentService.listComments(req.params.id, req.user));
});

export const addComment = asyncHandler(async (req, res) => {
  const comment = await commentService.addComment(req.params.id, req.body, req.user);
  sendSuccess(res, comment, { status: 201, message: 'Comment added' });
});
