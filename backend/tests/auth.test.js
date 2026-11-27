import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { api, app, auth, createUser } from './helpers.js';

describe('Auth API', () => {
  const credentials = { name: 'Jane Doe', email: 'jane@example.com', password: 'Secret123' };

  it('registers a user with the "user" role and sets an httpOnly cookie', async () => {
    const res = await api().post('/api/auth/register').send({ ...credentials, role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ email: 'jane@example.com', role: 'user' });
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/helpdesk_token=.+HttpOnly/);
  });

  it('rejects duplicate emails', async () => {
    await api().post('/api/auth/register').send(credentials);
    const res = await api().post('/api/auth/register').send(credentials);
    expect(res.status).toBe(409);
  });

  it('validates registration input', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'J', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['body.name', 'body.email', 'body.password']));
  });

  it('logs in with valid credentials and rejects invalid ones', async () => {
    await api().post('/api/auth/register').send(credentials);

    const ok = await api()
      .post('/api/auth/login')
      .send({ email: 'JANE@example.com', password: credentials.password });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTypeOf('string');

    const bad = await api().post('/api/auth/login').send({ email: credentials.email, password: 'Wrong1234' });
    expect(bad.status).toBe(401);
    expect(bad.body.error.message).toBe('Invalid email or password');
  });

  it('blocks deactivated accounts', async () => {
    const { user, token } = await createUser({ isActive: false });
    const login = await api().post('/api/auth/login').send({ email: user.email, password: 'Password123' });
    expect(login.status).toBe(403);

    const me = await api().get('/api/auth/me').set(auth(token));
    expect(me.status).toBe(401);
  });

  it('returns the current user for a valid token and 401 otherwise', async () => {
    const { token } = await createUser();
    expect((await api().get('/api/auth/me').set(auth(token))).status).toBe(200);
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set(auth('garbage'))).status).toBe(401);
  });

  it('authenticates through the cookie and clears it on logout', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(credentials);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    await agent.post('/api/auth/logout');
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  it('strips mongo operators from input', async () => {
    await api().post('/api/auth/register').send(credentials);
    const res = await api()
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(422);
  });
});
