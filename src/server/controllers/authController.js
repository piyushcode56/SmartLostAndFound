import bcrypt from 'bcryptjs';
import { query, queryOne } from '../config/db.js';
import { signToken } from '../middleware/auth.js';
import { HttpError, email, password, phone, text } from '../utils/helpers.js';

const publicUser = ({ id, name, email: mail, phone: tel, role }) => ({ id, name, email: mail, phone: tel, role });

// Simple brake on password guessing: 10 wrong tries per address+email in 15 minutes
const failures = new Map();
const WINDOW = 15 * 60 * 1000;

export async function register(req, res) {
  const data = {
    name: text(req.body.name, 'Name', { min: 2, max: 100 }),
    email: email(req.body.email),
    password: password(req.body.password),
    phone: phone(req.body.phone),
  };
  if (await queryOne('SELECT id FROM users WHERE email = ?', [data.email])) throw new HttpError(409, 'This email is already registered');
  const { insertId } = await query(
    'INSERT INTO users (name, email, password_hash, phone) VALUES (?, ?, ?, ?)',
    [data.name, data.email, await bcrypt.hash(data.password, 12), data.phone],
  );
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [insertId]);
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}

export async function login(req, res) {
  const mail = String(req.body.email || '').trim().toLowerCase();
  const key = `${req.ip}|${mail}`;
  const entry = failures.get(key);
  if (entry && entry.count >= 10 && Date.now() - entry.first < WINDOW) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes');

  const user = await queryOne('SELECT * FROM users WHERE email = ?', [mail]);
  if (!user || !(await bcrypt.compare(String(req.body.password || ''), user.password_hash))) {
    const fresh = !entry || Date.now() - entry.first >= WINDOW;
    failures.set(key, fresh ? { count: 1, first: Date.now() } : { ...entry, count: entry.count + 1 });
    throw new HttpError(401, 'Wrong email or password');
  }
  if (user.status === 'blocked') throw new HttpError(403, 'Your account is blocked');
  failures.delete(key);
  res.json({ token: signToken(user), user: publicUser(user) });
}

export function me(req, res) {
  res.json(publicUser(req.user));
}

export async function updateProfile(req, res) {
  const name = text(req.body.name, 'Name', { min: 2, max: 100 });
  const tel = phone(req.body.phone);
  await query('UPDATE users SET name = ?, phone = ? WHERE id = ?', [name, tel, req.user.id]);
  res.json(publicUser({ ...req.user, name, phone: tel }));
}

export async function changePassword(req, res) {
  const next = password(req.body.newPassword);
  const row = await queryOne('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
  if (!(await bcrypt.compare(String(req.body.currentPassword || ''), row.password_hash))) throw new HttpError(400, 'Current password is wrong');
  // Raising token_version logs out every other device
  await query('UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [await bcrypt.hash(next, 12), req.user.id]);
  const user = await queryOne('SELECT * FROM users WHERE id = ?', [req.user.id]);
  res.json({ token: signToken(user) });
}
