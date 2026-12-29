// Ownership claims: submit -> admin review -> handover.
import path from 'path';
import { query, queryOne, transaction } from '../config/db.js';
import { isAdmin } from '../middleware/auth.js';
import { deleteImage, saveImage, uploadRoot } from '../middleware/upload.js';
import { HttpError, id, text } from '../utils/helpers.js';
import { notify, notifyAdmins } from '../utils/notify.js';

export async function create(req, res) {
  const foundId = id(req.body.found_id, 'Found item');
  const proof = text(req.body.proof, 'Proof of ownership', { min: 20, max: 2000 });
  const found = await queryOne('SELECT * FROM found_items WHERE id = ?', [foundId]);
  if (!found || found.status !== 'approved') throw new HttpError(404, 'This item is not open for claims');
  if (found.user_id === req.user.id) throw new HttpError(400, 'You cannot claim an item you reported');
  if (await queryOne("SELECT id FROM claims WHERE found_id = ? AND status = 'approved'", [foundId])) {
    throw new HttpError(409, 'This item already has an approved claim');
  }
  if (await queryOne("SELECT id FROM claims WHERE found_id = ? AND user_id = ? AND status = 'pending'", [foundId, req.user.id])) {
    throw new HttpError(409, 'You already have a claim waiting for review');
  }
  const { tries } = await queryOne('SELECT COUNT(*) AS tries FROM claims WHERE found_id = ? AND user_id = ?', [foundId, req.user.id]);
  if (tries >= 3) throw new HttpError(429, 'You reached the claim limit for this item');

  let lostId = null;
  if (req.body.lost_id) {
    lostId = id(req.body.lost_id, 'Lost report');
    if (!(await queryOne('SELECT id FROM lost_items WHERE id = ? AND user_id = ?', [lostId, req.user.id]))) {
      throw new HttpError(400, 'That lost report is not yours');
    }
  }

  const image = saveImage(req.file, 'proofs');
  const { insertId } = await query(
    'INSERT INTO claims (found_id, lost_id, user_id, proof, proof_image) VALUES (?, ?, ?, ?, ?)',
    [foundId, lostId, req.user.id, proof, image],
  );
  await notify(found.user_id, 'Someone claimed an item you found', `A claim was submitted for "${found.name}". An administrator will verify it.`, '/claims');
  await notifyAdmins('New ownership claim', `${req.user.name} claimed "${found.name}".`, '/admin/claims');
  res.status(201).json({ id: insertId });
}

// Claims I made, and claims on items I found. Contact details appear only after approval.
export async function list(req, res) {
  const base = (contactJoin, extra) => `
    SELECT cl.id, cl.status, cl.admin_note, cl.created_at, cl.found_id, f.name AS item, f.image, ${extra}
      IF(cl.status IN ('approved','returned'), u.name, NULL) AS contact_name,
      IF(cl.status IN ('approved','returned'), u.email, NULL) AS contact_email,
      IF(cl.status IN ('approved','returned'), u.phone, NULL) AS contact_phone
    FROM claims cl JOIN found_items f ON f.id = cl.found_id JOIN users u ON u.id = ${contactJoin}`;
  const made = await query(`${base('f.user_id', 'cl.proof, cl.proof_image,')} WHERE cl.user_id = ? ORDER BY cl.id DESC LIMIT 100`, [req.user.id]);
  const received = await query(`${base('cl.user_id', '')} WHERE f.user_id = ? ORDER BY cl.id DESC LIMIT 100`, [req.user.id]);
  res.json({ made, received });
}

// Proof photos are private: only the claimant and administrators can open them
export async function proofImage(req, res) {
  const claim = await queryOne('SELECT user_id, proof_image FROM claims WHERE id = ?', [id(req.params.id)]);
  if (!claim?.proof_image || (claim.user_id !== req.user.id && !isAdmin(req.user))) throw new HttpError(404, 'Not found');
  res.sendFile(path.join(uploadRoot(), 'proofs', path.basename(claim.proof_image)), { dotfiles: 'allow' });
}

export async function withdraw(req, res) {
  const claim = await queryOne('SELECT * FROM claims WHERE id = ? AND user_id = ?', [id(req.params.id), req.user.id]);
  if (!claim) throw new HttpError(404, 'Claim not found');
  if (claim.status !== 'pending') throw new HttpError(400, 'Only a pending claim can be withdrawn');
  await query('DELETE FROM claims WHERE id = ?', [claim.id]);
  deleteImage(claim.proof_image, 'proofs');
  res.json({ message: 'Claim withdrawn' });
}

// The finder (or an admin) confirms the item was handed to the owner
export async function markReturned(req, res) {
  const claimId = id(req.params.id);
  const note = text(req.body.note, 'Note', { max: 500 });
  const claim = await transaction(async (run) => {
    const [row] = await run(
      `SELECT cl.*, f.name AS item, f.user_id AS finder FROM claims cl JOIN found_items f ON f.id = cl.found_id WHERE cl.id = ? FOR UPDATE`,
      [claimId],
    );
    if (!row || (row.finder !== req.user.id && !isAdmin(req.user))) throw new HttpError(404, 'Claim not found');
    if (row.status !== 'approved') throw new HttpError(400, 'Only an approved claim can be marked as returned');

    await run("UPDATE claims SET status = 'returned' WHERE id = ?", [row.id]);
    await run("UPDATE found_items SET status = 'returned' WHERE id = ?", [row.found_id]);
    await run('INSERT INTO returned_items (claim_id, found_id, lost_id, owner_id, handled_by, note) VALUES (?, ?, ?, ?, ?, ?)',
      [row.id, row.found_id, row.lost_id, row.user_id, req.user.id, note]);
    const history = 'INSERT INTO status_history (item_type, item_id, status, note, changed_by) VALUES (?, ?, ?, ?, ?)';
    await run(history, ['found', row.found_id, 'returned', 'Returned to owner', req.user.id]);
    if (row.lost_id) {
      await run("UPDATE lost_items SET status = 'returned' WHERE id = ?", [row.lost_id]);
      await run("UPDATE matches SET status = 'confirmed' WHERE lost_id = ? AND found_id = ?", [row.lost_id, row.found_id]);
      await run(history, ['lost', row.lost_id, 'returned', 'Item recovered', req.user.id]);
    }
    return row;
  });
  await notify(claim.user_id, 'Item returned', `"${claim.item}" is marked as returned to you.`, '/claims');
  await notify(claim.finder, 'Thank you!', `"${claim.item}" is marked as returned to its owner.`, '/claims');
  res.json({ message: 'Marked as returned' });
}
