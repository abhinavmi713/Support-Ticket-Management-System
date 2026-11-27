import * as userService from '../services/user.service.js';
import * as activityService from '../services/activity.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listUsers = asyncHandler(async (req, res) => {
  const { items, meta } = await userService.listUsers(req.query);
  sendSuccess(res, items, { meta });
});

export const listAdmins = asyncHandler(async (_req, res) => {
  sendSuccess(res, await userService.listAdmins());
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user);
  sendSuccess(res, user, { message: 'User updated' });
});

export const listActivity = asyncHandler(async (req, res) => {
  const { items, meta } = await activityService.listActivity(req.query);
  sendSuccess(res, items, { meta });
});
