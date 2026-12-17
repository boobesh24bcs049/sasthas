import multer from 'multer';
import { failure } from '../utils/apiResponse.js';
import { isValidationError } from './validate.js';

export function notFound(req, res) {
  return failure(res, { status: 404, message: 'Route not found' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (isValidationError(error)) {
    return failure(res, {
      status: 422, message: 'Validation failed',
      data: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    });
  }
  if (error.type === 'entity.parse.failed') return failure(res, { status: 400, message: 'Invalid JSON body' });
  if (error.type === 'entity.too.large') return failure(res, { status: 413, message: 'Request body too large' });
  if (error.name === 'CastError') return failure(res, { status: 400, message: 'Invalid resource identifier' });
  if (error.name === 'ValidationError') return failure(res, { status: 422, message: 'Invalid record' });
  if (error.name === 'VersionError') return failure(res, { status: 409, message: 'This record changed. Refresh it and try again.' });
  if (error.code === 11000) return failure(res, { status: 409, message: error.keyPattern?.phoneKey
    ? 'This phone number is already linked to an account' : 'A unique value is already in use' });
  if (error instanceof multer.MulterError) {
    return failure(res, { status: 422, message: error.code === 'LIMIT_FILE_SIZE' ? 'Files must be 10 MB or smaller' : 'Invalid upload' });
  }
  if (Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 500) {
    return failure(res, { status: error.statusCode, message: error.message });
  }
  if (error.statusCode === 503 || ['MongoServerSelectionError', 'MongoNetworkError', 'MongooseServerSelectionError'].includes(error.name)) {
    return failure(res, { status: 503, message: 'Service temporarily unavailable' });
  }
  console.error('Unhandled request error', req.method, req.route?.path, error.name);
  return failure(res, { status: 500, message: 'Internal server error' });
}
