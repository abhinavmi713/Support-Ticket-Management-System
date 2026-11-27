import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

function normalize(error) {
  if (error instanceof ApiError) return error;

  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((e) => ({ field: e.path, message: e.message }));
    return new ApiError(422, 'Validation failed', { details });
  }
  if (error instanceof mongoose.Error.CastError) {
    return ApiError.badRequest(`Invalid value for ${error.path}`);
  }
  if (error?.code === 11000) {
    const field = Object.keys(error.keyValue || {})[0] || 'field';
    return ApiError.conflict(`A record with this ${field} already exists`);
  }
  if (error?.type === 'entity.parse.failed') {
    return ApiError.badRequest('Malformed JSON body');
  }
  if (error?.type === 'entity.too.large') {
    return new ApiError(413, 'Request body too large', { code: 'PAYLOAD_TOO_LARGE' });
  }
  return null;
}

export function errorHandler(error, req, res, _next) {
  const apiError = normalize(error);

  if (!apiError) {
    logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, error);
    return res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Something went wrong. Please try again later.',
        ...(env.isProduction ? {} : { stack: error.stack }),
      },
    });
  }

  return res.status(apiError.statusCode).json({
    success: false,
    error: {
      code: apiError.code,
      message: apiError.message,
      ...(apiError.details ? { details: apiError.details } : {}),
    },
  });
}

export function notFound(req, _res, next) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}
