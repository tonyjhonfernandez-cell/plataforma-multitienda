// Aplica las migraciones pendientes de server/migrations (en orden, una sola vez cada una).
// Uso: DATABASE_URL=postgres://... node scripts/migrate.js
// Cada migración es un .sql, o un .js cuando además hay que copiar fotos en /uploads
// (exporta `default async (client, { uploadsDir })` y corre dentro de la misma transacción).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { CONFIG } from '../src/config.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations');

export async function migrate(client, log = console.log, uploadsDir = CONFIG.uploadsDir) {
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    nombre text PRIMARY KEY, aplicada_en timestamptz NOT NULL DEFAULT now())`);
  const done = new Set((await client.query('SELECT nombre FROM schema_migrations')).rows.map((r) => r.nombre));
  const files = fs.readdirSync(dir).filter((f) => /^\d+_.+\.(sql|js)$/.test(f)).sort();
  for (const f of files) {
    if (done.has(f)) continue;
    await client.query('BEGIN');
    try {
      if (f.endsWith('.js')) {
        const mod = await import(pathToFileURL(path.join(dir, f)).href);
        await mod.default(client, { uploadsDir });
      } else {
        await client.query(fs.readFileSync(path.join(dir, f), 'utf8'));
      }
      await client.query('INSERT INTO schema_migrations (nombre) VALUES ($1)', [f]);
      await client.query('COMMIT');
      log(`Migración aplicada: ${f}`);
    } catch (e) {
      await client.query('ROLLBACK');
      throw new Error(`Falló la migración ${f}: ${e.message}`);
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await migrate(client);
    console.log('Base de datos al día.');
  } finally {
    await client.end();
  }
}
