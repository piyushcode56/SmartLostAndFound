// Small helpers shared by the controllers: errors, input checks and pagination.
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export function text(value, label, { min = 0, max = 190 } = {}) {
  const clean = String(value ?? '').trim();
  if (min && !clean) throw new HttpError(400, `${label} is required`);
  if (clean.length < min) throw new HttpError(400, `${label} must be at least ${min} characters`);
  if (clean.length > max) throw new HttpError(400, `${label} must be at most ${max} characters`);
  return clean;
}

export function id(value, label = 'Id') {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) throw new HttpError(400, `${label} is not valid`);
  return number;
}

export function email(value) {
  const clean = text(value, 'Email', { min: 1 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new HttpError(400, 'Email is not valid');
  return clean;
}

export function password(value) {
  const clean = String(value ?? '');
  // bcrypt only reads the first 72 bytes
  if (clean.length < 8 || Buffer.byteLength(clean) > 72) throw new HttpError(400, 'Password must be 8 to 72 characters');
  return clean;
}

export function phone(value) {
  const clean = text(value, 'Phone', { max: 20 });
  if (clean && !/^\+?[0-9 ()-]{7,20}$/.test(clean)) throw new HttpError(400, 'Phone number is not valid');
  return clean;
}

export const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

export function pastDate(value, label = 'Date') {
  const clean = String(value ?? '');
  const parsed = new Date(`${clean}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== clean) {
    throw new HttpError(400, `${label} is not valid`);
  }
  if (clean > today()) throw new HttpError(400, `${label} cannot be in the future`);
  return clean;
}

// Reads ?page= and ?limit=. Both are forced to safe integers, so they can go into the SQL text.
export function paging(reqQuery, defaultLimit = 9) {
  const page = Math.max(1, Math.floor(Number(reqQuery.page)) || 1);
  const limit = Math.min(50, Math.max(1, Math.floor(Number(reqQuery.limit)) || defaultLimit));
  return { page, limit, sql: `LIMIT ${limit} OFFSET ${(page - 1) * limit}` };
}

export const pageResult = (items, total, { page, limit }) => ({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });

// Escape % and _ so a search for "50%" does not act as a wildcard
export const like = (value) => `%${String(value).replace(/[\\%_]/g, '\\$&')}%`;
