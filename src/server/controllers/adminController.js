import { query, queryOne, transaction } from '../config/db.js';
import { deleteImage } from '../middleware/upload.js';
import { HttpError, id, like, pageResult, paging, text } from '../utils/helpers.js';
import { findMatches } from '../utils/matchService.js';
import { notify } from '../utils/notify.js';
import { addHistory, destroyReport, searchFilters, tableFor } from './itemController.js';
import { MATCH_SELECT, parseDetails } from './matchController.js';

export async function stats(req, res) {
  const totals = await queryOne(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM lost_items) AS lost,
    (SELECT COUNT(*) FROM found_items) AS found,
    (SELECT COUNT(*) FROM lost_items WHERE status = 'pending') + (SELECT COUNT(*) FROM found_items WHERE status = 'pending') AS pendingReports,
    (SELECT COUNT(*) FROM claims WHERE status = 'pending') AS pendingClaims,
    (SELECT COUNT(*) FROM matches WHERE status <> 'dismissed') AS matches,
    (SELECT COUNT(*) FROM returned_items) AS returned`);
  const byCategory = await query(`SELECT c.name AS label,
      (SELECT COUNT(*) FROM lost_items WHERE category_id = c.id) + (SELECT COUNT(*) FROM found_items WHERE category_id = c.id) AS value
    FROM categories c ORDER BY value DESC, c.name LIMIT 10`);
  const byMonth = await query(`SELECT month AS label, COUNT(*) AS value FROM (
      SELECT DATE_FORMAT(created_at, '%Y-%m') AS month FROM lost_items
      UNION ALL SELECT DATE_FORMAT(created_at, '%Y-%m') FROM found_items) AS reports
    GROUP BY month ORDER BY month DESC LIMIT 6`);
  const claimStatus = await query('SELECT status AS label, COUNT(*) AS value FROM claims GROUP BY status');
  const matchLevels = await query("SELECT level AS label, COUNT(*) AS value FROM matches WHERE status <> 'dismissed' GROUP BY level");
  res.json({ totals, byCategory, byMonth: byMonth.reverse(), claimStatus, matchLevels });
}

// ---------- Users ----------

export async function users(req, res) {
  const page = paging(req.query, 10);
  const term = like(req.query.q || '');
  const where = 'WHERE (name LIKE ? OR email LIKE ?)';
  const { total } = await queryOne(`SELECT COUNT(*) AS total FROM users ${where}`, [term, term]);
  const items = await query(`SELECT id, name, email, phone, role, status, created_at FROM users ${where} ORDER BY id DESC ${page.sql}`, [term, term]);
  res.json(pageResult(items, total, page));
}

// Admins manage normal users. Only the super admin manages admins and changes roles.
async function manageableUser(req) {
  const target = await queryOne('SELECT * FROM users WHERE id = ?', [id(req.params.id)]);
  if (!target) throw new HttpError(404, 'User not found');
  if (target.id === req.user.id) throw new HttpError(400, 'You cannot change your own account here');
  if (target.role === 'superadmin') throw new HttpError(403, 'The super admin cannot be changed');
  if (target.role === 'admin' && req.user.role !== 'superadmin') throw new HttpError(403, 'Only the super admin can manage admins');
  return target;
}

export async function updateUser(req, res) {
  const target = await manageableUser(req);
  const status = req.body.status ?? target.status;
  const role = req.body.role ?? target.role;
  if (!['active', 'blocked'].includes(status)) throw new HttpError(400, 'Unknown status');
  if (!['user', 'admin'].includes(role)) throw new HttpError(400, 'Unknown role');
  if (role !== target.role && req.user.role !== 'superadmin') throw new HttpError(403, 'Only the super admin can change roles');
  await query('UPDATE users SET status = ?, role = ? WHERE id = ?', [status, role, target.id]);
  res.json({ message: 'User updated' });
}

export async function deleteUser(req, res) {
  const target = await manageableUser(req);
  const history = await queryOne(
    'SELECT r.id FROM returned_items r JOIN found_items f ON f.id = r.found_id WHERE r.owner_id = ? OR f.user_id = ? LIMIT 1',
    [target.id, target.id],
  );
  if (history) throw new HttpError(400, 'This user has returned-item records. Block the account instead');
  for (const type of ['lost', 'found']) {
    const reports = await query(`SELECT id, image FROM ${tableFor(type)} WHERE user_id = ?`, [target.id]);
    for (const report of reports) await destroyReport(type, report);
  }
  const claims = await query('SELECT proof_image FROM claims WHERE user_id = ?', [target.id]);
  claims.forEach((claim) => deleteImage(claim.proof_image, 'proofs'));
  await query('DELETE FROM users WHERE id = ?', [target.id]);
  res.json({ message: 'User deleted' });
}

// ---------- Categories ----------

export async function createCategory(req, res) {
  const name = text(req.body.name, 'Name', { min: 2, max: 60 });
  const { insertId } = await query('INSERT INTO categories (name) VALUES (?)', [name]);
  res.status(201).json({ id: insertId, name });
}

export async function updateCategory(req, res) {
  const name = text(req.body.name, 'Name', { min: 2, max: 60 });
  const result = await query('UPDATE categories SET name = ? WHERE id = ?', [name, id(req.params.id)]);
  if (!result.affectedRows) throw new HttpError(404, 'Category not found');
  res.json({ message: 'Category updated' });
}

export async function deleteCategory(req, res) {
  const categoryId = id(req.params.id);
  const used = await queryOne(
    'SELECT (SELECT COUNT(*) FROM lost_items WHERE category_id = ?) + (SELECT COUNT(*) FROM found_items WHERE category_id = ?) AS total',
    [categoryId, categoryId],
  );
  if (Number(used.total)) throw new HttpError(409, 'This category is used by reports and cannot be deleted');
  await query('DELETE FROM categories WHERE id = ?', [categoryId]);
  res.json({ message: 'Category deleted' });
}

// ---------- Reports ----------

export async function reports(req, res) {
  const table = tableFor(req.params.type);
  const { where, params } = searchFilters(req.query);
  if (['pending', 'approved', 'rejected', 'returned'].includes(req.query.status)) {
    where.push('i.status = ?');
    params.push(req.query.status);
  }
  const page = paging(req.query, 10);
  const from = `FROM ${table} i JOIN categories c ON c.id = i.category_id JOIN users u ON u.id = i.user_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`;
  const { total } = await queryOne(`SELECT COUNT(*) AS total ${from}`, params);
  const items = await query(`SELECT i.*, c.name AS category, u.name AS reporter ${from} ORDER BY i.id DESC ${page.sql}`, params);
  res.json(pageResult(items, total, page));
}

export async function reviewReport(req, res) {
  const { type } = req.params;
  const table = tableFor(type);
  const { action } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new HttpError(400, 'Unknown action');
  const note = text(req.body.note, 'Reason', { min: action === 'reject' ? 3 : 0, max: 500 });

  const item = await queryOne(`SELECT * FROM ${table} WHERE id = ?`, [id(req.params.id)]);
  if (!item) throw new HttpError(404, 'Report not found');
  if (item.status === 'returned') throw new HttpError(400, 'This item was already returned');
  if (type === 'found' && action === 'reject' && await queryOne("SELECT id FROM claims WHERE found_id = ? AND status = 'approved'", [item.id])) {
    throw new HttpError(400, 'Reject the approved claim first');
  }

  const status = action === 'approve' ? 'approved' : 'rejected';
  await query(`UPDATE ${table} SET status = ?, admin_note = ? WHERE id = ?`, [status, note, item.id]);
  await addHistory(type, item.id, status, note, req.user.id);
  await notify(item.user_id, `Report ${status}`, `Your ${type} report "${item.name}" was ${status}.${note ? ` Note: ${note}` : ''}`, `/items/${type}/${item.id}`);
  const matches = status === 'approved' ? await findMatches(type, { ...item, status }) : 0;
  res.json({ message: `Report ${status}`, matches });
}

export async function deleteReport(req, res) {
  const { type } = req.params;
  const item = await queryOne(`SELECT * FROM ${tableFor(type)} WHERE id = ?`, [id(req.params.id)]);
  if (!item) throw new HttpError(404, 'Report not found');
  if (item.status === 'returned') throw new HttpError(400, 'Returned items are kept as records');
  await destroyReport(type, item);
  res.json({ message: 'Report deleted' });
}

// ---------- Matches ----------

export async function matches(req, res) {
  const page = paging(req.query, 10);
  const where = ['High', 'Medium', 'Low'].includes(req.query.level) ? 'WHERE m.level = ?' : '';
  const params = where ? [req.query.level] : [];
  const { total } = await queryOne(`SELECT COUNT(*) AS total FROM matches m ${where}`, params);
  const rows = await query(`${MATCH_SELECT} ${where} ORDER BY m.score DESC, m.id DESC ${page.sql}`, params);
  res.json(pageResult(parseDetails(rows), total, page));
}

export async function updateMatch(req, res) {
  const { status } = req.body;
  if (!['suggested', 'confirmed', 'dismissed'].includes(status)) throw new HttpError(400, 'Unknown status');
  const result = await query('UPDATE matches SET status = ? WHERE id = ?', [status, id(req.params.id)]);
  if (!result.affectedRows) throw new HttpError(404, 'Match not found');
  res.json({ message: 'Match updated' });
}

export async function rescan(req, res) {
  const lost = await query("SELECT * FROM lost_items WHERE status = 'approved'");
  let total = 0;
  for (const item of lost) total += await findMatches('lost', item);
  res.json({ message: `Scan finished: ${total} possible matches` });
}

// ---------- Claims ----------

export async function claims(req, res) {
  const page = paging(req.query, 10);
  const filtered = ['pending', 'approved', 'rejected', 'returned'].includes(req.query.status);
  const where = filtered ? 'WHERE cl.status = ?' : '';
  const params = filtered ? [req.query.status] : [];
  const { total } = await queryOne(`SELECT COUNT(*) AS total FROM claims cl ${where}`, params);
  const items = await query(
    `SELECT cl.*, f.name AS item, f.description AS item_description, f.secret_detail, f.location AS found_location, f.event_date AS found_date,
       u.name AS claimant, u.email AS claimant_email, l.name AS lost_name, l.description AS lost_description, l.secret_detail AS lost_secret,
       l.location AS lost_location, l.event_date AS lost_date, m.score
     FROM claims cl JOIN found_items f ON f.id = cl.found_id JOIN users u ON u.id = cl.user_id
     LEFT JOIN lost_items l ON l.id = cl.lost_id
     LEFT JOIN matches m ON m.lost_id = cl.lost_id AND m.found_id = cl.found_id
     ${where} ORDER BY cl.id DESC ${page.sql}`,
    params,
  );
  res.json(pageResult(items, total, page));
}

export async function reviewClaim(req, res) {
  const { action } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new HttpError(400, 'Unknown action');
  const note = text(req.body.note, 'Reason', { min: action === 'reject' ? 3 : 0, max: 500 });
  const claimId = id(req.params.id);
  const status = action === 'approve' ? 'approved' : 'rejected';

  const { claim, others } = await transaction(async (run) => {
    const [row] = await run('SELECT * FROM claims WHERE id = ?', [claimId]);
    if (!row) throw new HttpError(404, 'Claim not found');
    // Lock the item so two admins cannot approve two claims at the same moment
    const [item] = await run('SELECT name, status FROM found_items WHERE id = ? FOR UPDATE', [row.found_id]);
    const [current] = await run('SELECT status FROM claims WHERE id = ? FOR UPDATE', [claimId]);
    const allowed = action === 'approve' ? ['pending'] : ['pending', 'approved'];
    if (!allowed.includes(current.status)) throw new HttpError(400, `This claim is already ${current.status}`);

    let losers = [];
    if (action === 'approve') {
      if (item.status !== 'approved') throw new HttpError(400, 'The found report must be approved first');
      losers = await run("SELECT id, user_id FROM claims WHERE found_id = ? AND id <> ? AND status = 'pending'", [row.found_id, claimId]);
      await run("UPDATE claims SET status = 'rejected', admin_note = 'Another claim was approved' WHERE found_id = ? AND id <> ? AND status = 'pending'",
        [row.found_id, claimId]);
    }
    await run('UPDATE claims SET status = ?, admin_note = ? WHERE id = ?', [status, note, claimId]);
    await run('INSERT INTO status_history (item_type, item_id, status, note, changed_by) VALUES (?, ?, ?, ?, ?)',
      ['found', row.found_id, `claim ${status}`, note, req.user.id]);
    return { claim: { ...row, item: item.name }, others: losers };
  });

  const extra = status === 'approved' ? ' Contact details are now on your Claims page.' : note ? ` Reason: ${note}` : '';
  await notify(claim.user_id, `Claim ${status}`, `Your claim for "${claim.item}" was ${status}.${extra}`, '/claims');
  for (const other of others) await notify(other.user_id, 'Claim rejected', `Another claim for "${claim.item}" was approved.`, '/claims');
  if (status === 'approved') {
    const finder = await queryOne('SELECT user_id FROM found_items WHERE id = ?', [claim.found_id]);
    await notify(finder.user_id, 'Claim approved', `The owner of "${claim.item}" was verified. See the Claims page to arrange the handover.`, '/claims');
  }
  res.json({ message: `Claim ${status}` });
}

// ---------- Notifications and returned items ----------

export async function sendNotification(req, res) {
  const title = text(req.body.title, 'Title', { min: 3, max: 150 });
  const message = text(req.body.message, 'Message', { min: 3, max: 600 });
  const targets = req.body.email
    ? await query('SELECT id FROM users WHERE email = ?', [String(req.body.email).trim().toLowerCase()])
    : await query("SELECT id FROM users WHERE status = 'active' AND role = 'user'");
  if (!targets.length) throw new HttpError(404, 'No matching user');
  for (const target of targets) await notify(target.id, title, message);
  res.json({ message: `Sent to ${targets.length} user(s)` });
}

export async function notifications(req, res) {
  const page = paging(req.query, 10);
  const { total } = await queryOne('SELECT COUNT(*) AS total FROM notifications');
  const items = await query(
    `SELECT n.id, n.title, n.message, n.is_read, n.created_at, u.name AS user FROM notifications n
     JOIN users u ON u.id = n.user_id ORDER BY n.id DESC ${page.sql}`,
  );
  res.json(pageResult(items, total, page));
}

export async function deleteNotification(req, res) {
  await query('DELETE FROM notifications WHERE id = ?', [id(req.params.id)]);
  res.json({ message: 'Deleted' });
}

export async function returnedItems(req, res) {
  const page = paging(req.query, 10);
  const { total } = await queryOne('SELECT COUNT(*) AS total FROM returned_items');
  const items = await query(
    `SELECT r.id, r.note, r.returned_at, r.found_id, f.name AS item, o.name AS owner, fu.name AS finder, h.name AS handled_by
     FROM returned_items r JOIN found_items f ON f.id = r.found_id JOIN users o ON o.id = r.owner_id
     JOIN users fu ON fu.id = f.user_id LEFT JOIN users h ON h.id = r.handled_by ORDER BY r.id DESC ${page.sql}`,
  );
  res.json(pageResult(items, total, page));
}
