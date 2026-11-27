import { describe, expect, it } from 'vitest';
import { api, auth, createTicket, createUser } from './helpers.js';

describe('Admin user management', () => {
  it('is restricted to admins', async () => {
    const { token } = await createUser();
    expect((await api().get('/api/admin/users').set(auth(token))).status).toBe(403);
    expect((await api().get('/api/admin/activity').set(auth(token))).status).toBe(403);
  });

  it('lists users with ticket counts and supports search', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser({ name: 'Unique Person' });
    await createTicket(user.token);

    const res = await api().get('/api/admin/users?search=unique').set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ name: 'Unique Person', ticketCount: 1 });
    expect(res.body.data[0].password).toBeUndefined();
  });

  it('promotes and deactivates users but protects the acting admin', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser();

    const promote = await api()
      .patch(`/api/admin/users/${user.user._id}`)
      .set(auth(admin.token))
      .send({ role: 'admin' });
    expect(promote.body.data.role).toBe('admin');

    const self = await api()
      .patch(`/api/admin/users/${admin.user._id}`)
      .set(auth(admin.token))
      .send({ isActive: false });
    expect(self.status).toBe(400);

    await api().patch(`/api/admin/users/${user.user._id}`).set(auth(admin.token)).send({ isActive: false });
    expect((await api().get('/api/auth/me').set(auth(user.token))).status).toBe(401);
  });

  it('applies role changes to existing tokens immediately', async () => {
    const admin = await createUser({ role: 'admin' });
    const other = await createUser({ role: 'admin' });
    await api().patch(`/api/admin/users/${other.user._id}`).set(auth(admin.token)).send({ role: 'user' });
    expect((await api().get('/api/admin/users').set(auth(other.token))).status).toBe(403);
  });
});

describe('Dashboard stats', () => {
  it('scopes stats to the user and gives admins global stats', async () => {
    const admin = await createUser({ role: 'admin' });
    const alice = await createUser();
    const bob = await createUser();
    const ticket = await createTicket(alice.token, { priority: 'urgent' });
    await createTicket(bob.token, { priority: 'low' });
    await api().patch(`/api/tickets/${ticket._id}/status`).set(auth(admin.token)).send({ status: 'resolved' });

    const mine = await api().get('/api/dashboard/stats').set(auth(alice.token));
    expect(mine.status).toBe(200);
    expect(mine.body.data.total).toBe(1);
    expect(mine.body.data.byStatus.resolved).toBe(1);
    expect(mine.body.data.recentActivity).toBeUndefined();

    const global = await api().get('/api/dashboard/stats').set(auth(admin.token));
    expect(global.body.data).toMatchObject({ total: 2, userCount: 2, unassignedOpen: 1 });
    expect(global.body.data.byPriority).toMatchObject({ urgent: 1, low: 1, medium: 0, high: 0 });
    expect(global.body.data.trend).toHaveLength(14);
    expect(global.body.data.trend.at(-1).count).toBe(2);
    expect(global.body.data.avgResolutionHours).toBeGreaterThanOrEqual(0);
  });
});

describe('Infrastructure', () => {
  it('reports health', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
  });

  it('returns JSON 404s for unknown API routes', async () => {
    const res = await api().get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('handles malformed JSON bodies', async () => {
    const res = await api()
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Malformed JSON body');
  });

  it('sets security headers', async () => {
    const res = await api().get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
