import { z } from 'zod';
import {
  SORTABLE_TICKET_FIELDS,
  TICKET_CATEGORY,
  TICKET_PRIORITY,
  TICKET_STATUS,
} from '../config/constants.js';
import { csvEnum, objectId, paginationQuery } from './common.js';

const categories = Object.values(TICKET_CATEGORY);
const priorities = Object.values(TICKET_PRIORITY);
const statuses = Object.values(TICKET_STATUS);

const title = z.string().trim().min(5, 'Title must be at least 5 characters').max(150);
const description = z
  .string()
  .trim()
  .min(10, 'Description must be at least 10 characters')
  .max(5000);

export const createTicketSchema = z.object({
  title,
  description,
  category: z.enum(categories).default(TICKET_CATEGORY.GENERAL),
  priority: z.enum(priorities).default(TICKET_PRIORITY.MEDIUM),
});

export const updateTicketSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    category: z.enum(categories).optional(),
    priority: z.enum(priorities).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const updateStatusSchema = z.object({ status: z.enum(statuses) });

export const assignTicketSchema = z.object({ assignedTo: objectId.nullable() });

const isoDate = z.coerce.date({ error: 'Invalid date' });

export const listTicketsQuery = z
  .object({
    ...paginationQuery,
    search: z.string().trim().max(100).optional(),
    status: csvEnum(statuses),
    priority: csvEnum(priorities),
    category: csvEnum(categories),
    assignedTo: z.union([objectId, z.literal('unassigned'), z.literal('me')]).optional(),
    createdBy: objectId.optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    sortBy: z.enum(SORTABLE_TICKET_FIELDS).default('createdAt'),
    order: z.enum(['asc', 'desc']).default('desc'),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '"from" must be before "to"',
    path: ['from'],
  });
