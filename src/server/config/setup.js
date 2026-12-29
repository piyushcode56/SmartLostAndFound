// Runs on every start: creates the first super admin and the default categories.
import bcrypt from 'bcryptjs';
import { query, queryOne } from './db.js';

const CATEGORIES = ['Electronics', 'Bags', 'Wallets & Purses', 'Documents & IDs', 'Keys', 'Jewellery & Watches', 'Clothing', 'Books & Stationery', 'Pets', 'Other'];

export async function setup() {
  const { total } = await queryOne('SELECT COUNT(*) AS total FROM categories');
  if (!total) {
    for (const name of CATEGORIES) await query('INSERT IGNORE INTO categories (name) VALUES (?)', [name]);
  }

  if (await queryOne("SELECT id FROM users WHERE role = 'superadmin' LIMIT 1")) return;
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 8) {
    console.warn('No super admin created: set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env');
    return;
  }
  await query(
    "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'superadmin')",
    [ADMIN_NAME || 'Super Admin', ADMIN_EMAIL.toLowerCase(), await bcrypt.hash(ADMIN_PASSWORD, 12)],
  );
  console.log(`Super admin created: ${ADMIN_EMAIL}`);
}
