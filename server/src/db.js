import pg from 'pg';
import { CONFIG } from './config.js';

// numeric → número de JavaScript (los precios llegan como 8.5, no como "8.50")
pg.types.setTypeParser(1700, (v) => (v === null ? null : Number(v)));

export const pool = new pg.Pool({ connectionString: CONFIG.databaseUrl, max: 10, idleTimeoutMillis: 30000 });

export const q = (text, params) => pool.query(text, params);

/** Ejecuta varias consultas en una sola transacción. */
export async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
