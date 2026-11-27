import { z } from 'zod';
import { ROLES } from '../config/constants.js';
import { paginationQuery } from './common.js';

export const listUsersQuery = z.object({
  ...paginationQuery,
  search: z.string().trim().max(100).optional(),
  role: z.enum(Object.values(ROLES)).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export const updateUserSchema = z
  .object({
    role: z.enum(Object.values(ROLES)).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Provide role or isActive');
