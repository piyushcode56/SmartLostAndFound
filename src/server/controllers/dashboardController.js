import { query, queryOne } from '../config/db.js';

export async function categories(req, res) {
  res.json(await query('SELECT id, name FROM categories ORDER BY name'));
}

export async function summary(req, res) {
  const userId = req.user.id;
  const counts = await queryOne(
    `SELECT
      (SELECT COUNT(*) FROM lost_items WHERE user_id = ?) AS lost,
      (SELECT COUNT(*) FROM found_items WHERE user_id = ?) AS found,
      (SELECT COUNT(*) FROM matches m JOIN lost_items l ON l.id = m.lost_id JOIN found_items f ON f.id = m.found_id
        WHERE (l.user_id = ? OR f.user_id = ?) AND m.status <> 'dismissed' AND l.status = 'approved' AND f.status = 'approved') AS matches,
      (SELECT COUNT(*) FROM claims WHERE user_id = ?) AS claims,
      (SELECT COUNT(*) FROM returned_items r JOIN found_items f ON f.id = r.found_id WHERE r.owner_id = ? OR f.user_id = ?) AS returned`,
    Array(7).fill(userId),
  );
  const recent = await query(
    `(SELECT 'lost' AS type, id, name, location, event_date, image, created_at FROM lost_items WHERE status = 'approved')
     UNION ALL
     (SELECT 'found' AS type, id, name, location, event_date, image, created_at FROM found_items WHERE status = 'approved')
     ORDER BY created_at DESC LIMIT 6`,
  );
  res.json({ counts, recent });
}
