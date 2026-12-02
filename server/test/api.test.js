// Pruebas de la API contra una base de datos real (vacía).
// Uso: DATABASE_URL=postgres://... npm test   (¡borra los datos de esa base!)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';

const PORT = 3990 + Math.floor(Math.random() * 9);
process.env.PORT = String(PORT);
process.env.UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'cataloko-test-'));
const B = `http://127.0.0.1:${PORT}`;
const post = (body) => fetch(`${B}/api`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
let db;

before(async () => {
  db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  const { migrate } = await import('../scripts/migrate.js');
  await migrate(db, () => {});
  const { hashPassword } = await import('../src/auth.js');
  await db.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ('USR-SUPER-01','MASTER','SUPER_ADMIN','admin',$1)", [await hashPassword('clave-admin')]);
  // Usuario traído de Google Sheets (hash SHA-256 + salt)
  await db.query("INSERT INTO tiendas (slug, nombre) VALUES ('vieja', 'Tienda vieja')");
  await db.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash, password_algo, legacy_salt) VALUES ('USR-1','vieja','TIENDA','vieja',encode(sha256(convert_to('sal::1234','UTF8')),'hex'),'sha256-salt','sal')");
  await import('../src/server.js');
  for (let i = 0; i < 50; i++) { try { await fetch(`${B}/api/health`); break; } catch (e) { await new Promise((r) => setTimeout(r, 100)); } }
});
after(async () => { await db.end(); setTimeout(() => process.exit(0), 50); });

test('salud y tienda inexistente', async () => {
  assert.equal((await (await fetch(`${B}/api/health`)).json()).ok, true);
  assert.equal((await (await fetch(`${B}/api/tienda?slug=nada`)).json()).notFound, true);
});

test('clave antigua de Google funciona y pasa a argon2', async () => {
  const r = await post({ action: 'login', usuario: 'Vieja', password: '1234' });
  assert.equal(r.ok, true);
  const u = (await db.query("SELECT password_algo FROM usuarios WHERE id = 'USR-1'")).rows[0];
  assert.equal(u.password_algo, 'argon2');
  assert.equal((await post({ action: 'login', usuario: 'vieja', password: '1234' })).ok, true);
});

test('flujo completo: crear tienda, producto, foto y verla en público', async () => {
  const sa = await post({ action: 'login', usuario: 'admin', password: 'clave-admin' });
  assert.equal(sa.user.rol, 'SUPER_ADMIN');
  const c = await post({ action: 'sa_create_store', token: sa.token, slug: 'Mi Tienda', nombreTienda: 'Mi Tienda', usuario: 'ana', password: 'abcd', whatsapp: '987654321' });
  assert.equal(c.slug, 'mi-tienda');
  const t = (await post({ action: 'login', usuario: 'ana', password: 'abcd' })).token;
  // Foto PNG de 1x1 generada aquí mismo
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await post({ action: 'admin_upload_image', token: t, base64: png, prefix: 'prod' });
  assert.match(up.url, /^\/uploads\/mi-tienda\/prod_.+\.webp$/);
  assert.ok(fs.existsSync(path.join(process.env.UPLOADS_DIR, 'mi-tienda', path.basename(up.url).replace('.webp', '-w500.webp'))));
  const p = await post({ action: 'admin_save_product', token: t, nombre: 'Torta', precio: '12,5', descripcion: 'x', imagenes: [up.url] });
  assert.equal(p.ok, true);
  const pub = await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json();
  assert.equal(pub.productos[0].precio, 12.5);
  assert.equal(pub.config.whatsapp, '51987654321');
  // Agotado: desaparece del público pero sigue en el panel
  await post({ action: 'admin_toggle_product', token: t, idProd: p.id, estado: 'AGOTADO' });
  assert.equal((await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json()).productos.length, 0);
  assert.equal((await post({ action: 'admin_get_data', token: t })).productos[0].estado, 'AGOTADO');
  // Plantilla guardada
  await post({ action: 'admin_save_config', token: t, nombre: 'Mi Tienda', redes: { plantilla: 'neon' } });
  assert.equal((await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json()).config.redes.plantilla, 'neon');
  // Vista previa para WhatsApp en la página de la tienda
  const html = await (await fetch(`${B}/mi-tienda`)).text();
  assert.match(html, /<title>Mi Tienda · Catálogo online<\/title>/);
});

test('cada tienda solo toca lo suyo y sin sesión no hay acceso', async () => {
  const t = (await post({ action: 'login', usuario: 'vieja', password: '1234' })).token;
  assert.equal((await post({ action: 'sa_list_stores', token: t })).ok, false);
  const otro = await post({ action: 'admin_save_product', token: t, slug: 'mi-tienda', nombre: 'Intruso', precio: 1 });
  const mia = await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json();
  assert.ok(!mia.productos.some((x) => x.nombre === 'Intruso'));
  assert.ok(otro.ok); // se guardó, pero en SU tienda ("vieja")
  assert.equal((await post({ action: 'admin_get_data' })).authError, true);
});

test('suspender una tienda corta su sesión y la oculta', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  const t = (await post({ action: 'login', usuario: 'ana', password: 'abcd' })).token;
  const cuentas = (await post({ action: 'sa_list_stores', token: sa })).cuentas;
  const ana = cuentas.find((x) => x.usuario === 'ana');
  await post({ action: 'sa_toggle_status', token: sa, idUsuario: ana.idUsuario, estado: 'SUSPENDIDO' });
  assert.equal((await post({ action: 'admin_get_data', token: t })).authError, true);
  assert.equal((await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json()).suspended, true);
  assert.equal((await post({ action: 'login', usuario: 'ana', password: 'abcd' })).ok, false);
});
