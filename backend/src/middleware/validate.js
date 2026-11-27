import { ApiError } from '../utils/ApiError.js';

/**
 * Validates and replaces req.body / req.query / req.params with the parsed
 * (coerced, trimmed, defaulted) output of the given zod schemas.
 */
export const validate = (schemas) => (req, _res, next) => {
  const details = [];

  for (const [source, schema] of Object.entries(schemas)) {
    const result = schema.safeParse(req[source] ?? {});
    if (result.success) {
      req[source] = result.data;
    } else {
      result.error.issues.forEach((issue) => {
        details.push({ field: [source, ...issue.path].join('.'), message: issue.message });
      });
    }
  }

  if (details.length > 0) {
    return next(new ApiError(422, 'Validation failed', { details }));
  }
  next();
};
