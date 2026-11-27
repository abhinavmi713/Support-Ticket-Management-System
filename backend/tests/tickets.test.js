import { describe, expect, it } from 'vitest';
import { api, auth, createTicket, createUser } from './helpers.js';

describe('Tickets API', () => {
  it('creates a ticket with a generated ticket number and defaults', async () => {
    const { token, user } = await createUser();
    const res = await api()
      .post('/api/tickets')
      .set(auth(token))
      .send({ title: 'Printer is broken', description: 'The office printer jams on every page.' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'open',
      priority: 'medium',
      category: 'general',
      commentCount: 0,
    });
    expect(res.body.data.ticketNumber).toMatch(/^TCK-\d+$/);
    expect(res.body.data.createdBy._id).toBe(String(user._id));
  });

  it('ignores client-supplied status and owner on create', async () => {
    const { token, user } = await createUser();
    const other = await createUser();
    const ticket = await createTicket(token, { status: 'resolved', createdBy: String(other.user._id) });
    expect(ticket.status).toBe('open');
    expect(ticket.createdBy._id).toBe(String(user._id));
  });

  it('validates ticket input', async () => {
    const { token } = await createUser();
    const res = await api()
      .post('/api/tickets')
      .set(auth(token))
      .send({ title: 'Hi', description: 'short', priority: 'critical' });
    expect(res.status).toBe(422);
  });

  it('only lists the requesting user\'s own tickets', async () => {
    const alice = await createUser();
    const bob = await createUser();
    await createTicket(alice.token);
    await createTicket(alice.token);
    await createTicket(bob.token);

    const res = await api().get('/api/tickets').set(auth(alice.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta.total).toBe(2);
  });

  it('hides other users\' tickets behind a 404', async () => {
    const alice = await createUser();
    const bob = await createUser();
    const ticket = await createTicket(alice.token);

    expect((await api().get(`/api/tickets/${ticket._id}`).set(auth(bob.token))).status).toBe(404);
    expect(
      (await api().patch(`/api/tickets/${ticket._id}`).set(auth(bob.token)).send({ title: 'Hijacked title' })).status,
    ).toBe(404);
    expect((await api().delete(`/api/tickets/${ticket._id}`).set(auth(bob.token))).status).toBe(404);
  });

  it('rejects malformed ids', async () => {
    const { token } = await createUser();
    const res = await api().get('/api/tickets/not-an-id').set(auth(token));
    expect(res.status).toBe(422);
  });

  it('lets the owner edit an open ticket but not once it is in progress', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);

    const edit = await api()
      .patch(`/api/tickets/${ticket._id}`)
      .set(auth(owner.token))
      .send({ title: 'Updated ticket title', priority: 'urgent' });
    expect(edit.status).toBe(200);
    expect(edit.body.data).toMatchObject({ title: 'Updated ticket title', priority: 'urgent' });

    await api().patch(`/api/tickets/${ticket._id}/status`).set(auth(admin.token)).send({ status: 'in_progress' });

    const blocked = await api()
      .patch(`/api/tickets/${ticket._id}`)
      .set(auth(owner.token))
      .send({ title: 'Another new title' });
    expect(blocked.status).toBe(403);
  });

  it('rejects unknown fields on update', async () => {
    const owner = await createUser();
    const ticket = await createTicket(owner.token);
    const res = await api().patch(`/api/tickets/${ticket._id}`).set(auth(owner.token)).send({ status: 'closed' });
    expect(res.status).toBe(422);
  });

  it('restricts status changes and assignment to admins', async () => {
    const owner = await createUser();
    const ticket = await createTicket(owner.token);
    const status = await api()
      .patch(`/api/tickets/${ticket._id}/status`)
      .set(auth(owner.token))
      .send({ status: 'resolved' });
    expect(status.status).toBe(403);

    const assign = await api()
      .patch(`/api/tickets/${ticket._id}/assign`)
      .set(auth(owner.token))
      .send({ assignedTo: String(owner.user._id) });
    expect(assign.status).toBe(403);
  });

  it('enforces valid status transitions and tracks resolution time', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);
    const setStatus = (status) =>
      api().patch(`/api/tickets/${ticket._id}/status`).set(auth(admin.token)).send({ status });

    const resolved = await setStatus('resolved');
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.resolvedAt).toBeTruthy();

    const closed = await setStatus('closed');
    expect(closed.body.data.closedAt).toBeTruthy();

    expect((await setStatus('resolved')).status).toBe(400);

    const reopened = await setStatus('open');
    expect(reopened.body.data).toMatchObject({ status: 'open', resolvedAt: null, closedAt: null });
  });

  it('assigns tickets only to active admins', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const ticket = await createTicket(owner.token);
    const assign = (assignedTo) =>
      api().patch(`/api/tickets/${ticket._id}/assign`).set(auth(admin.token)).send({ assignedTo });

    expect((await assign(String(owner.user._id))).status).toBe(400);

    const ok = await assign(String(admin.user._id));
    expect(ok.status).toBe(200);
    expect(ok.body.data.assignedTo._id).toBe(String(admin.user._id));

    const cleared = await assign(null);
    expect(cleared.body.data.assignedTo).toBeNull();
  });

  it('lets owners delete open tickets and admins delete any ticket', async () => {
    const owner = await createUser();
    const admin = await createUser({ role: 'admin' });
    const first = await createTicket(owner.token);
    const second = await createTicket(owner.token);

    expect((await api().delete(`/api/tickets/${first._id}`).set(auth(owner.token))).status).toBe(204);

    await api().patch(`/api/tickets/${second._id}/status`).set(auth(admin.token)).send({ status: 'resolved' });
    expect((await api().delete(`/api/tickets/${second._id}`).set(auth(owner.token))).status).toBe(403);
    expect((await api().delete(`/api/tickets/${second._id}`).set(auth(admin.token))).status).toBe(204);
    expect((await api().get(`/api/tickets/${second._id}`).set(auth(admin.token))).status).toBe(404);
  });

  describe('listing', () => {
    async function seedTickets() {
      const owner = await createUser();
      const admin = await createUser({ role: 'admin' });
      await createTicket(owner.token, { title: 'Login page crashes', priority: 'urgent', category: 'bug' });
      await createTicket(owner.token, { title: 'Billing address change', priority: 'low', category: 'billing' });
      const third = await createTicket(owner.token, { title: 'Slow dashboard load', priority: 'medium' });
      await api().patch(`/api/tickets/${third._id}/status`).set(auth(admin.token)).send({ status: 'resolved' });
      return { owner, admin };
    }

    it('lets admins see every ticket', async () => {
      const { admin } = await seedTickets();
      await createTicket((await createUser()).token);
      const res = await api().get('/api/tickets').set(auth(admin.token));
      expect(res.body.meta.total).toBe(4);
    });

    it('filters by status, priority and category', async () => {
      const { admin } = await seedTickets();
      const byStatus = await api().get('/api/tickets?status=resolved').set(auth(admin.token));
      expect(byStatus.body.data.map((t) => t.title)).toEqual(['Slow dashboard load']);

      const byPriority = await api().get('/api/tickets?priority=urgent,low').set(auth(admin.token));
      expect(byPriority.body.meta.total).toBe(2);

      const byCategory = await api().get('/api/tickets?category=billing').set(auth(admin.token));
      expect(byCategory.body.data[0].title).toBe('Billing address change');
    });

    it('searches title, description and ticket number', async () => {
      const { admin } = await seedTickets();
      const res = await api().get('/api/tickets?search=login').set(auth(admin.token));
      expect(res.body.data).toHaveLength(1);

      const regexSafe = await api().get('/api/tickets?search=.*').set(auth(admin.token));
      expect(regexSafe.status).toBe(200);
      expect(regexSafe.body.data).toHaveLength(0);
    });

    it('sorts by priority severity', async () => {
      const { admin } = await seedTickets();
      const res = await api().get('/api/tickets?sortBy=priority&order=desc').set(auth(admin.token));
      expect(res.body.data.map((t) => t.priority)).toEqual(['urgent', 'medium', 'low']);
    });

    it('paginates results', async () => {
      const { admin } = await seedTickets();
      const res = await api().get('/api/tickets?page=2&limit=2').set(auth(admin.token));
      expect(res.body.data).toHaveLength(1);
      expect(res.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2, hasNextPage: false });
    });

    it('rejects invalid query parameters', async () => {
      const { admin } = await seedTickets();
      const res = await api().get('/api/tickets?status=pending&limit=500').set(auth(admin.token));
      expect(res.status).toBe(422);
    });
  });
});
