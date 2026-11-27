import { z } from 'zod';
import { paginationQuery } from './common.js';

export const notificationQuery = z.object({
  ...paginationQuery,
  unreadOnly: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .default(false),
});
