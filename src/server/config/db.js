// Database connection. Every value goes through ? placeholders (prepared statements).
import fs from 'fs';
import mysql from 'mysql2/promise';

let pool;

function config() {
  return {
    host: process.env.MYSQL_HOST || 'localhost',
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || '',
    ...(process.env.MYSQL_SSL === 'true' && { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }),
  };
}

export const databaseName = () => process.env.MYSQL_DATABASE || 'smart_lost_found';

// SELECT returns rows; INSERT/UPDATE/DELETE return { insertId, affectedRows }
export async function query(sql, params = []) {
  const [result] = await pool.execute(sql, params);
  return result;
}

export async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0];
}

// Run several queries that must all succeed or all fail
export async function transaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const run = async (sql, params = []) => (await connection.execute(sql, params))[0];
    const result = await work(run);
    await connection.commit();
    return result;
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
}

export async function initDb() {
  const connection = await mysql.createConnection({ ...config(), multipleStatements: true });
  const schema = fs.readFileSync(new URL('../../../database.sql', import.meta.url), 'utf8');
  // database.sql names the default database; swap in the configured one
  await connection.query(schema.replaceAll('`smart_lost_found`', mysql.escapeId(databaseName())));
  await connection.end();

  pool = mysql.createPool({ ...config(), database: databaseName(), charset: 'utf8mb4', dateStrings: ['DATE'] });
}

export const closeDb = () => pool.end();
