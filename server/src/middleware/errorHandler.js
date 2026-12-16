import { isValidationError } from './validate.js';
import multer from 'multer';

export function notFound(req, res) {
  res.status(404).json({ success: false, data: null, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  if (isValidationError(error)) {
    return res.status(422).json({ success: false, data: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })), message: 'Validation failed' });
  }
  if (error?.name === 'CastError') return res.status(400).json({ success: false, data: null, message: 'Invalid resource identifier' });
  if (error?.name === 'VersionError') return res.status(409).json({ success: false, data: null, message: 'This record changed. Refresh it and try again.' });
  if (error?.code === 11000) return res.status(409).json({ success: false, data: null, message: 'A unique value is already in use' });
  if (error instanceof multer.MulterError) return res.status(422).json({ success: false, data: null, message: error.code === 'LIMIT_FILE_SIZE' ? 'Files must be 10 MB or smaller' : 'Invalid upload' });
  if (error?.statusCode) return res.status(error.statusCode).json({ success: false, data: null, message: error.message });
  if (process.env.NODE_ENV !== 'production') console.error(error);
  return res.status(500).json({ success: false, data: null, message: 'Internal server error' });
}
