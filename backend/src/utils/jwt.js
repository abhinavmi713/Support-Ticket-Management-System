import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ISSUER = 'helpdesk-api';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    issuer: ISSUER,
    algorithm: 'HS256',
  });
}

export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { issuer: ISSUER, algorithms: ['HS256'] });
}

export function tokenMaxAgeMs(token) {
  const { exp } = jwt.decode(token);
  return exp * 1000 - Date.now();
}
