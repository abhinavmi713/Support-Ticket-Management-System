import { describe, expect, it } from 'vitest';
import { eventBus } from '../src/events/index.js';
import { ActivityLog, Notification } from '../src/models/index.js';
import { api, auth, createTicket, createUser } from './helpers.js';

describe('Comments', () => {
  it('lets the owner and any admin comment, but not other users', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const stranger = await createUser();
    const ticket = await createTicket(owner.token);
    const comment = (token, body) =>
      api().post(`/api/tickets/${ticket._id}/comments`).set(auth(token)).send({ body });

    expect((await comment(owner.token, 'Any update?')).status).toBe(201);
    const reply = await comment(admin.token, 'Looking into it now.');
    expect(reply.status).toBe(201);
    expect(reply.body.data.author).toMatchObject({ name: admin.user.name, role: 'admin' });
    expect((await comment(stranger.token, 'Me too')).status).toBe(404);

    const list = await api().get(`/api/tickets/${ticket._id}/comments`).set(auth(owner.token));
    expect(list.body.data.map((c) => c.body)).toEqual(['Any update?', 'Looking into it now.']);

    const detail = await api().get(`/api/tickets/${ticket._id}`).set(auth(owner.token));
    expect(detail.body.data.commentCount).toBe(2);
  });

  it('rejects empty comments and comments on closed tickets', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);

    const empty = await api().post(`/api/tickets/${ticket._id}/comments`).set(auth(owner.token)).send({ body: '   ' });
    expect(empty.status).toBe(422);

    await api().patch(`/api/tickets/${ticket._id}/status`).set(auth(admin.token)).send({ status: 'closed' });
    const closed = await api()
      .post(`/api/tickets/${ticket._id}/comments`)
      .set(auth(owner.token))
      .send({ body: 'Hello?' });
    expect(closed.status).toBe(409);
  });
});

describe('Event-driven workflow', () => {
  it('records an activity log entry for every ticket event', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);
    const url = `/api/tickets/${ticket._id}`;

    await api().patch(url).set(auth(owner.token)).send({ priority: 'urgent' });
    await api().post(`${url}/comments`).set(auth(owner.token)).send({ body: 'Please hurry' });
    await api().patch(`${url}/assign`).set(auth(admin.token)).send({ assignedTo: String(admin.user._id) });
    await api().patch(`${url}/status`).set(auth(admin.token)).send({ status: 'resolved' });
    await eventBus.flush();

    const events = (await ActivityLog.find({ ticket: ticket._id }).sort({ createdAt: 1 })).map((a) => a.event);
    expect(events).toEqual(
      expect.arrayContaining([
        'ticket.created',
        'ticket.updated',
        'comment.added',
        'ticket.assigned',
        'ticket.status_changed',
        'ticket.resolved',
      ]),
    );

    const activity = await api().get(`${url}/activity`).set(auth(owner.token));
    expect(activity.status).toBe(200);
    expect(activity.body.data.length).toBe(6);
    expect(activity.body.data.find((a) => a.event === 'ticket.status_changed').message).toBe(
      'changed status from open to resolved',
    );
  });

  it('notifies admins of new tickets and owners of admin actions', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);
    await eventBus.flush();

    expect(await Notification.countDocuments({ recipient: admin.user._id, type: 'ticket.created' })).toBe(1);
    expect(await Notification.countDocuments({ recipient: owner.user._id })).toBe(0);

    await api().post(`/api/tickets/${ticket._id}/comments`).set(auth(admin.token)).send({ body: 'On it' });
    await api().patch(`/api/tickets/${ticket._id}/status`).set(auth(admin.token)).send({ status: 'resolved' });
    await eventBus.flush();

    const types = (await Notification.find({ recipient: owner.user._id })).map((n) => n.type).sort();
    expect(types).toEqual(['comment.added', 'ticket.resolved']);

    const res = await api().get('/api/notifications').set(auth(owner.token));
    expect(res.body.meta.unreadCount).toBe(2);

    const markOne = await api().patch(`/api/notifications/${res.body.data[0]._id}/read`).set(auth(owner.token));
    expect(markOne.body.data.read).toBe(true);
    expect((await api().patch(`/api/notifications/${res.body.data[0]._id}/read`).set(auth(admin.token))).status).toBe(404);

    await api().patch('/api/notifications/read-all').set(auth(owner.token));
    const after = await api().get('/api/notifications?unreadOnly=true').set(auth(owner.token));
    expect(after.body.meta.unreadCount).toBe(0);
  });

  it('keeps the audit trail when a ticket is deleted', async () => {
    const owner = await createUser();
    const ticket = await createTicket(owner.token);
    await api().delete(`/api/tickets/${ticket._id}`).set(auth(owner.token));
    await eventBus.flush();

    const entry = await ActivityLog.findOne({ event: 'ticket.deleted' });
    expect(entry).toMatchObject({ ticketNumber: ticket.ticketNumber, ticket: null });
  });

  it('isolates failing handlers from the request and other handlers', async () => {
    let ran = false;
    eventBus.subscribe('test.event', () => {
      throw new Error('boom');
    });
    eventBus.subscribe('test.event', () => {
      ran = true;
    });
    eventBus.publish('test.event', {});
    await eventBus.flush();
    expect(ran).toBe(true);
  });
});
