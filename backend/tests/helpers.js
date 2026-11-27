import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/index.js';
import { signToken } from '../src/utils/jwt.js';

export const app = createApp();
export const api = () => request(app);

let counter = 0;

export async function createUser({ role = 'user', name, isActive = true } = {}) {
  counter += 1;
  const user = await User.create({
    name: name || `${role} ${counter}`,
    email: `${role}${counter}@test.com`,
    password: 'Password123',
    role,
    isActive,
  });
  return { user, token: signToken(user) };
}

export const auth = (token) => ({ Authorization: `Bearer ${token}` });

export async function createTicket(token, overrides = {}) {
  const res = await api()
    .post('/api/tickets')
    .set(auth(token))
    .send({
      title: 'Cannot access my account',
      description: 'I get an error every time I try to log in.',
      category: 'account',
      priority: 'high',
      ...overrides,
    });
  return res.body.data;
}
