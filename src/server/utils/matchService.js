// Runs the matching engine against the database.
import { query } from '../config/db.js';
import { compare, MIN_SCORE } from './matching.js';
import { aiEnabled, aiSimilarity } from './ai.js';
import { notify } from './notify.js';

// Compare one approved report with every approved report of the opposite type
export async function findMatches(type, item) {
  const otherTable = type === 'lost' ? 'found_items' : 'lost_items';
  const candidates = await query(
    `SELECT * FROM ${otherTable} WHERE status = 'approved' AND user_id <> ? ORDER BY (category_id = ?) DESC, created_at DESC LIMIT 500`,
    [item.user_id, item.category_id],
  );

  let found = 0;
  let aiCalls = 0;
  for (const other of candidates) {
    const lost = type === 'lost' ? item : other;
    const foundItem = type === 'lost' ? other : item;
    let result = compare(lost, foundItem);

    // AI only for plausible pairs, to keep cost and waiting time low
    if (aiEnabled() && result.score >= MIN_SCORE - 15 && aiCalls < 10) {
      aiCalls++;
      const description = await aiSimilarity(lost, foundItem);
      if (description !== null) result = compare(lost, foundItem, { description });
    }

    if (result.score < MIN_SCORE) {
      await query("DELETE FROM matches WHERE lost_id = ? AND found_id = ? AND status = 'suggested'", [lost.id, foundItem.id]);
      continue;
    }
    found++;
    const saved = await query(
      `INSERT INTO matches (lost_id, found_id, score, level, details) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), level = VALUES(level), details = VALUES(details)`,
      [lost.id, foundItem.id, result.score, result.level, JSON.stringify(result.details)],
    );
    // affectedRows is 1 only for a brand new match
    if (saved.affectedRows === 1) {
      const message = `"${lost.name}" and "${foundItem.name}" are a ${result.score}% match (${result.level} confidence).`;
      await notify(lost.user_id, 'Possible match found', message, '/matches');
      await notify(foundItem.user_id, 'Possible match found', message, '/matches');
    }
  }
  return found;
}
