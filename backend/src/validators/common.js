import { z } from 'zod';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

export const idParams = z.object({ id: objectId });

export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

/** Accepts "a,b" or ["a","b"] and returns a de-duplicated array of allowed values. */
export const csvEnum = (values) =>
  z
    .union([z.string(), z.array(z.string())])
    .transform((input) => (Array.isArray(input) ? input : input.split(',')))
    .transform((list) => [...new Set(list.map((item) => item.trim()).filter(Boolean))])
    .pipe(z.array(z.enum(values)))
    .optional();
