import { describe, expect, it } from 'vitest';
import { seedDemoData } from '../src/services/demoData.service.js';
import { ActivityLog, Comment, Ticket, User } from '../src/models/index.js';
import { api } from './helpers.js';

describe('Demo data seeding', () => {
  it('creates demo users and tickets with history, and only on an empty database', async () => {
    const result = await seedDemoData();
    expect(result).toEqual({ users: 4, tickets: 10 });

    expect(await User.countDocuments({ role: 'admin' })).toBe(2);
    expect(await Ticket.countDocuments()).toBe(10);
    expect(await Ticket.countDocuments({ status: 'resolved' })).toBe(2);
    expect(await Comment.countDocuments()).toBeGreaterThan(0);
    expect(await ActivityLog.countDocuments({ event: 'ticket.created' })).toBe(10);

    expect(await seedDemoData()).toBeNull();
    expect(await Ticket.countDocuments()).toBe(10);

    const login = await api().post('/api/auth/login').send({ email: 'admin@helpdesk.com', password: 'Admin@1234' });
    expect(login.status).toBe(200);
  });

  it('recreates data on reset', async () => {
    await seedDemoData();
    const result = await seedDemoData({ reset: true });
    expect(result.tickets).toBe(10);
    expect(await Ticket.countDocuments()).toBe(10);
  });
});
