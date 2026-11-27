import { env } from '../config/env.js';
import { ROLES } from '../config/constants.js';
import { User } from '../models/index.js';
import { logger } from '../utils/logger.js';

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD if no account exists for that email. */
export async function ensureAdminAccount() {
  const { name, email, password } = env.admin;
  if (!email || !password) {
    logger.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set; skipping admin bootstrap');
    return;
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) return;

  await User.create({ name, email, password, role: ROLES.ADMIN });
  logger.info(`Admin account created for ${email}`);
}
