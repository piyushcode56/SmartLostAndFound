// Lost and found reports. Both tables have the same columns, so one controller serves both.
import { query, queryOne } from '../config/db.js';
import { isAdmin } from '../middleware/auth.js';
import { deleteImage, saveImage } from '../middleware/upload.js';
import { HttpError, id, like, pageResult, paging, pastDate, text } from '../utils/helpers.js';
import { compare, DUPLICATE_SCORE, variants } from '../utils/matching.js';
import { notifyAdmins } from '../utils/notify.js';

// Table names come only from this fixed list, never from the visitor
const TABLES = { lost: 'lost_items', found: 'found_items' };

export function tableFor(type) {
  if (!Object.hasOwn(TABLES, type)) throw new HttpError(404, 'Not found');
  return TABLES[type];
}

export const addHistory = (type, itemId, status, note, userId) =>
  query('INSERT INTO status_history (item_type, item_id, status, note, changed_by) VALUES (?, ?, ?, ?, ?)', [type, itemId, status, note, userId]);

// Columns that are safe to show to other people (no secret_detail)
const PUBLIC = `i.id, i.user_id, i.category_id, i.name, i.brand, i.color, i.description, i.location, i.event_date,
  i.image, i.status, i.created_at, c.name AS category`;

// Builds the WHERE part shared by the public search and the admin list
export function searchFilters(q) {
  const where = [];
  const params = [];
  const words = String(q.q || '').match(/[\p{L}\p{N}]+/gu) || [];
  for (const word of words.slice(0, 6)) {
    const options = variants(word);
    const fields = ['i.name', 'i.brand', 'i.color', 'i.description', 'i.location', 'c.name'];
    where.push(`(${options.flatMap(() => fields.map((f) => `${f} LIKE ?`)).join(' OR ')})`);
    for (const option of options) params.push(...fields.map(() => like(option)));
  }
  if (q.category) {
    where.push('i.category_id = ?');
    params.push(id(q.category, 'Category'));
  }
  for (const field of ['color', 'brand', 'location']) {
    if (q[field]) {
      where.push(`i.${field} LIKE ?`);
      params.push(like(q[field]));
    }
  }
  if (q.from) {
    where.push('i.event_date >= ?');
    params.push(pastDate(q.from, 'From date'));
  }
  if (q.to) {
    where.push('i.event_date <= ?');
    params.push(String(q.to));
  }
  return { where, params };
}

export async function list(req, res) {
  const table = tableFor(req.params.type);
  const { where, params } = searchFilters(req.query);
  where.unshift('i.status = ?');
  params.unshift(req.query.status === 'returned' ? 'returned' : 'approved');

  const page = paging(req.query);
  const from = `FROM ${table} i JOIN categories c ON c.id = i.category_id WHERE ${where.join(' AND ')}`;
  const { total } = await queryOne(`SELECT COUNT(*) AS total ${from}`, params);
  const order = req.query.sort === 'oldest' ? 'ASC' : 'DESC';
  const items = await query(`SELECT ${PUBLIC} ${from} ORDER BY i.event_date ${order}, i.id ${order} ${page.sql}`, params);
  res.json(pageResult(items, total, page));
}

export async function mine(req, res) {
  const table = tableFor(req.params.type);
  const page = paging(req.query);
  const { total } = await queryOne(`SELECT COUNT(*) AS total FROM ${table} WHERE user_id = ?`, [req.user.id]);
  const items = await query(
    `SELECT ${PUBLIC}, i.admin_note FROM ${table} i JOIN categories c ON c.id = i.category_id
     WHERE i.user_id = ? ORDER BY i.created_at DESC, i.id DESC ${page.sql}`,
    [req.user.id],
  );
  res.json(pageResult(items, total, page));
}

async function load(type, itemId) {
  const item = await queryOne(
    `SELECT i.*, c.name AS category, u.name AS reporter FROM ${tableFor(type)} i
     JOIN categories c ON c.id = i.category_id JOIN users u ON u.id = i.user_id WHERE i.id = ?`,
    [id(itemId)],
  );
  if (!item) throw new HttpError(404, 'Report not found');
  return item;
}

export async function detail(req, res) {
  const { type } = req.params;
  const item = await load(type, req.params.id);
  const owner = item.user_id === req.user.id;
  const myClaim = type === 'found'
    ? await queryOne('SELECT id, status FROM claims WHERE found_id = ? AND user_id = ? ORDER BY id DESC LIMIT 1', [item.id, req.user.id])
    : undefined;
  const visible = ['approved', 'returned'].includes(item.status) || owner || isAdmin(req.user) || myClaim;
  if (!visible) throw new HttpError(404, 'Report not found');

  if (!owner && !isAdmin(req.user)) {
    delete item.secret_detail;
    delete item.admin_note;
    delete item.duplicate_of;
  }
  const history = owner || isAdmin(req.user)
    ? await query('SELECT status, note, created_at FROM status_history WHERE item_type = ? AND item_id = ? ORDER BY id', [type, item.id])
    : [];
  const claimed = type === 'found'
    ? Boolean(await queryOne("SELECT id FROM claims WHERE found_id = ? AND status IN ('approved','returned') LIMIT 1", [item.id]))
    : false;
  res.json({ ...item, owner, history, myClaim: myClaim || null, claimed });
}

async function readForm(body) {
  const data = {
    category_id: id(body.category_id, 'Category'),
    name: text(body.name, 'Item name', { min: 2, max: 120 }),
    brand: text(body.brand, 'Brand', { max: 60 }),
    color: text(body.color, 'Color', { max: 60 }),
    description: text(body.description, 'Description', { min: 10, max: 2000 }),
    location: text(body.location, 'Location', { min: 2 }),
    event_date: pastDate(body.event_date),
    secret_detail: text(body.secret_detail, 'Private detail', { max: 500 }),
  };
  if (!(await queryOne('SELECT id FROM categories WHERE id = ?', [data.category_id]))) throw new HttpError(400, 'Category does not exist');
  return data;
}

// Looks for an earlier report that describes the same thing
async function findDuplicate(type, data, userId, ignoreId = 0) {
  const rows = await query(
    `SELECT * FROM ${tableFor(type)} WHERE category_id = ? AND id <> ? AND status IN ('pending','approved')
     ORDER BY (user_id = ?) DESC, created_at DESC LIMIT 200`,
    [data.category_id, ignoreId, userId],
  );
  return rows
    .map((row) => ({ row, score: compare(data, row, { sameType: true }).score }))
    .filter((r) => r.score >= DUPLICATE_SCORE)
    .sort((a, b) => b.score - a.score);
}

export async function create(req, res) {
  const { type } = req.params;
  const table = tableFor(type);
  const data = await readForm(req.body);
  const duplicates = await findDuplicate(type, data, req.user.id);
  const own = duplicates.find((d) => d.row.user_id === req.user.id);
  if (own && req.body.force !== 'true') {
    throw new HttpError(409, `You already reported a very similar item: "${own.row.name}" (${own.score}% alike).`, { duplicateId: own.row.id });
  }

  const image = saveImage(req.file, 'items');
  const { insertId } = await query(
    `INSERT INTO ${table} (user_id, category_id, name, brand, color, description, location, event_date, secret_detail, image, duplicate_of)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [req.user.id, data.category_id, data.name, data.brand, data.color, data.description, data.location, data.event_date,
      data.secret_detail, image, duplicates[0]?.row.id ?? null],
  );
  await addHistory(type, insertId, 'pending', 'Report submitted', req.user.id);
  await notifyAdmins(`New ${type} report`, `${req.user.name} reported "${data.name}". It is waiting for review.`, '/admin/reports');
  res.status(201).json({ id: insertId });
}

async function ownReport(req) {
  const item = await load(req.params.type, req.params.id);
  if (item.user_id !== req.user.id && !isAdmin(req.user)) throw new HttpError(403, 'This is not your report');
  if (item.status === 'returned') throw new HttpError(400, 'A returned item can no longer be changed');
  if (req.params.type === 'found' && await queryOne("SELECT id FROM claims WHERE found_id = ? AND status = 'approved' LIMIT 1", [item.id])) {
    throw new HttpError(400, 'This report has an approved claim and cannot be changed');
  }
  return item;
}

export async function update(req, res) {
  const { type } = req.params;
  const item = await ownReport(req);
  if (item.user_id !== req.user.id) throw new HttpError(403, 'Only the reporter can edit a report');
  const data = await readForm(req.body);
  const newImage = saveImage(req.file, 'items');
  // An edited report must be reviewed again, so its old match suggestions are removed
  await query(
    `UPDATE ${tableFor(type)} SET category_id = ?, name = ?, brand = ?, color = ?, description = ?, location = ?, event_date = ?,
     secret_detail = ?, image = ?, status = 'pending', admin_note = '' WHERE id = ?`,
    [data.category_id, data.name, data.brand, data.color, data.description, data.location, data.event_date,
      data.secret_detail, newImage || item.image, item.id],
  );
  if (newImage) deleteImage(item.image, 'items');
  await query(`DELETE FROM matches WHERE ${type}_id = ?`, [item.id]);
  await addHistory(type, item.id, 'pending', 'Report edited', req.user.id);
  res.json({ id: item.id });
}

// Deletes a report row with its history and files
export async function destroyReport(type, item) {
  if (type === 'found') {
    const claims = await query('SELECT proof_image FROM claims WHERE found_id = ?', [item.id]);
    claims.forEach((claim) => deleteImage(claim.proof_image, 'proofs'));
  }
  await query(`DELETE FROM ${tableFor(type)} WHERE id = ?`, [item.id]);
  await query('DELETE FROM status_history WHERE item_type = ? AND item_id = ?', [type, item.id]);
  deleteImage(item.image, 'items');
}

export async function remove(req, res) {
  const item = await ownReport(req);
  await destroyReport(req.params.type, item);
  res.json({ message: 'Report deleted' });
}
