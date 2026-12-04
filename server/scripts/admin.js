// Herramientas del super administrador desde el servidor.
//   node scripts/admin.js crear-admin <usuario>     crea el super admin (si no existe) y pide la clave
//   node scripts/admin.js cambiar-clave <usuario>   cambia la clave de cualquier usuario
import readline from 'node:readline';
import pg from 'pg';
import { CONFIG } from '../src/config.js';
import { hashPassword } from '../src/auth.js';
import { migrate } from './migrate.js';

const [cmd, usuarioRaw] = process.argv.slice(2);
const usuario = String(usuarioRaw || '').trim().toLowerCase();
if (!['crear-admin', 'cambiar-clave'].includes(cmd) || !usuario) {
  console.log('Uso: node scripts/admin.js crear-admin <usuario> | cambiar-clave <usuario>');
  process.exit(1);
}

function pedirClave(pregunta) {
  if (process.env.NUEVA_CLAVE) return Promise.resolve(process.env.NUEVA_CLAVE);
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.includes(pregunta)) rl.output.write(s); };
    rl.question(pregunta, (v) => { rl.close(); process.stdout.write('\n'); resolve(v); });
  });
}

const client = new pg.Client({ connectionString: CONFIG.databaseUrl });
await client.connect();
await migrate(client, () => {});
const clave = (await pedirClave('Nueva clave (no se verá al escribir): ')).trim();
if (clave.length < 6) { console.log('La clave debe tener al menos 6 caracteres.'); process.exit(1); }
const hash = await hashPassword(clave);
if (cmd === 'crear-admin') {
  const r = await client.query(`INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ('USR-SUPER-01', 'MASTER', 'SUPER_ADMIN', $1, $2)
    ON CONFLICT (id) DO NOTHING`, [usuario, hash]);
  console.log(r.rowCount ? `Super admin "${usuario}" creado.` : 'Ya existe un super admin (usa cambiar-clave).');
} else {
  const r = await client.query("UPDATE usuarios SET password_hash = $2, password_algo = 'argon2', legacy_salt = NULL WHERE usuario = $1", [usuario, hash]);
  await client.query('DELETE FROM sesiones WHERE usuario_id IN (SELECT id FROM usuarios WHERE usuario = $1)', [usuario]);
  console.log(r.rowCount ? `Clave de "${usuario}" cambiada.` : `No existe el usuario "${usuario}".`);
}
await client.end();
