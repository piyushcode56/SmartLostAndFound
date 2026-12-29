// JWT login check and role check.
import jwt from 'jsonwebtoken';
import { queryOne } from '../config/db.js';
import { HttpError } from '../utils/helpers.js';

export const signToken = (user) => jwt.sign({ id: user.id, v: user.token_version }, process.env.JWT_SECRET, { expiresIn: '7d' });

export async function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Please log in');
  }
  // Read the user each time, so blocking or a role change takes effect at once
  const user = await queryOne('SELECT id, name, email, phone, role, status, token_version, created_at FROM users WHERE id = ?', [payload.id]);
  if (!user || user.token_version !== payload.v) throw new HttpError(401, 'Your session ended. Please log in again');
  if (user.status === 'blocked') throw new HttpError(403, 'Your account is blocked');
  req.user = user;
  next();
}

export const isAdmin = (user) => user.role === 'admin' || user.role === 'superadmin';

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'You are not allowed to do this');
  next();
};
