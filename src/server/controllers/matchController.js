import { query, queryOne } from '../config/db.js';
import { pageResult, paging } from '../utils/helpers.js';

export const MATCH_SELECT = `
  SELECT m.id, m.score, m.level, m.details, m.status, m.created_at,
    l.id AS lost_id, l.name AS lost_name, l.image AS lost_image, l.location AS lost_location, l.event_date AS lost_date, l.user_id AS lost_user, l.status AS lost_status,
    f.id AS found_id, f.name AS found_name, f.image AS found_image, f.location AS found_location, f.event_date AS found_date, f.user_id AS found_user, f.status AS found_status
  FROM matches m JOIN lost_items l ON l.id = m.lost_id JOIN found_items f ON f.id = m.found_id`;

export const parseDetails = (rows) => rows.map((row) => ({ ...row, details: JSON.parse(row.details) }));

export async function myMatches(req, res) {
  const page = paging(req.query, 8);
  const where = "WHERE (l.user_id = ? OR f.user_id = ?) AND m.status <> 'dismissed' AND l.status = 'approved' AND f.status = 'approved'";
  const params = [req.user.id, req.user.id];
  const { total } = await queryOne(
    `SELECT COUNT(*) AS total FROM matches m JOIN lost_items l ON l.id = m.lost_id JOIN found_items f ON f.id = m.found_id ${where}`,
    params,
  );
  const rows = await query(`${MATCH_SELECT} ${where} ORDER BY m.score DESC, m.id DESC ${page.sql}`, params);
  res.json(pageResult(parseDetails(rows), total, page));
}
