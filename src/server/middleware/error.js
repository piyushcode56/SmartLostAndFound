// One place that turns every error into a clean JSON answer.
import multer from 'multer';
import { HttpError } from '../utils/helpers.js';

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...err.extra });
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'Image must be 3 MB or smaller' : 'Upload failed' });
  }
  if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That already exists' });
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ message: 'Bad request' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server' });
}
