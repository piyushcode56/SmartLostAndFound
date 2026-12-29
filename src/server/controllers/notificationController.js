import { query, queryOne } from '../config/db.js';
import { id, pageResult, paging } from '../utils/helpers.js';

export async function list(req, res) {
  const page = paging(req.query, 10);
  const counts = await queryOne(
    'SELECT COUNT(*) AS total, COALESCE(SUM(is_read = 0), 0) AS unread FROM notifications WHERE user_id = ?',
    [req.user.id],
  );
  const items = await query(`SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC ${page.sql}`, [req.user.id]);
  res.json({ ...pageResult(items, counts.total, page), unread: Number(counts.unread) });
}

export async function read(req, res) {
  await query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id(req.params.id), req.user.id]);
  res.json({ message: 'Read' });
}

export async function readAll(req, res) {
  await query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
  res.json({ message: 'All read' });
}

export async function remove(req, res) {
  await query('DELETE FROM notifications WHERE id = ? AND user_id = ?', [id(req.params.id), req.user.id]);
  res.json({ message: 'Deleted' });
}
