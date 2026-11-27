import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { tokenMaxAgeMs } from '../utils/jwt.js';
import { sendSuccess } from '../utils/response.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: 'lax',
  path: '/',
};

const setAuthCookie = (res, token) =>
  res.cookie(env.cookieName, token, { ...cookieOptions, maxAge: tokenMaxAgeMs(token) });

export const register = asyncHandler(async (req, res) => {
  const { user, token } = await authService.register(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user, token }, { status: 201, message: 'Account created' });
});

export const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body);
  setAuthCookie(res, token);
  sendSuccess(res, { user, token }, { message: 'Logged in' });
});

export const logout = (_req, res) => {
  res.clearCookie(env.cookieName, cookieOptions);
  sendSuccess(res, null, { message: 'Logged out' });
};

export const me = asyncHandler(async (req, res) => {
  sendSuccess(res, { user: await authService.getProfile(req.user._id) });
});
