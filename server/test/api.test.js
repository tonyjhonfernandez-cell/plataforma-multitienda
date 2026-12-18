// Pruebas de la API contra una base de datos real (vacía).
// Uso: DATABASE_URL=postgres://... npm test   (¡borra los datos de esa base!)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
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
  const c = await post({ action: 'sa_create_store', token: sa.token, slug: 'Mi Tienda', nombreTienda: 'Mi Tienda', usuario: 'ana', password: 'abcd1234', whatsapp: '987654321' });
  assert.equal(c.slug, 'mi-tienda');
  const t = (await post({ action: 'login', usuario: 'ana', password: 'abcd1234' })).token;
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
  const t = (await post({ action: 'login', usuario: 'ana', password: 'abcd1234' })).token;
  const cuentas = (await post({ action: 'sa_list_stores', token: sa })).cuentas;
  const ana = cuentas.find((x) => x.usuario === 'ana');
  await post({ action: 'sa_toggle_status', token: sa, idUsuario: ana.idUsuario, estado: 'SUSPENDIDO' });
  assert.equal((await post({ action: 'admin_get_data', token: t })).authError, true);
  assert.equal((await (await fetch(`${B}/api/tienda?slug=mi-tienda`)).json()).suspended, true);
  assert.equal((await post({ action: 'login', usuario: 'ana', password: 'abcd1234' })).ok, false);
});

test('registro propio con Koko: crea tienda, inicia sesión y frena abusos', async () => {
  const d1 = await post({ action: 'registro_disponible', slug: 'Dulces Ana', usuario: 'ana' });
  assert.equal(d1.slug, 'dulces-ana');
  assert.equal(d1.slugLibre, true);
  assert.equal(d1.usuarioLibre, false);            // "ana" ya existe (prueba anterior)
  assert.equal(d1.usuarioSugerido, 'ana-2');
  const malo = await post({ action: 'registro_tienda', nombreTienda: 'Dulces Ana', slug: 'dulces-ana', whatsapp: '12345', usuario: 'dulcesana', password: 'clave-segura' });
  assert.match(malo.error, /WhatsApp/);
  const corta = await post({ action: 'registro_tienda', nombreTienda: 'Dulces Ana', slug: 'dulces-ana', whatsapp: '987 654 321', usuario: 'dulcesana', password: '123' });
  assert.match(corta.error, /8 caracteres/);
  const robot = await post({ action: 'registro_tienda', sitioWeb: 'http://spam', nombreTienda: 'X', slug: 'xx-spam', whatsapp: '987654321', usuario: 'spam1', password: 'clave-segura' });
  assert.equal(robot.ok, false);
  const r = await post({ action: 'registro_tienda', nombreTienda: 'Dulces Ana', slug: 'dulces-ana', whatsapp: '987 654 321', usuario: 'DulcesAna', password: 'clave-segura' });
  assert.equal(r.ok, true);
  assert.equal(r.user.rol, 'TIENDA');
  assert.equal(r.user.slug, 'dulces-ana');
  const datos = await post({ action: 'admin_get_data', token: r.token });
  assert.equal(datos.ok, true);
  assert.equal(datos.config.whatsapp, '51987654321');
  assert.equal((await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).ok, true);
  // El enlace y el usuario ya no están libres
  const d2 = await post({ action: 'registro_disponible', slug: 'dulces-ana' });
  assert.equal(d2.slugLibre, false);
  assert.equal(d2.slugSugerido, 'dulces-ana-2');
  assert.match((await post({ action: 'registro_tienda', nombreTienda: 'Otra', slug: 'dulces-ana', whatsapp: '987654321', usuario: 'otra1', password: 'clave-segura' })).error, /enlace/);
  // Reservados
  assert.equal((await post({ action: 'registro_disponible', slug: 'admin' })).slugLibre, false);
  // Máximo 3 tiendas por día desde la misma conexión
  await post({ action: 'registro_tienda', nombreTienda: 'T2', slug: 'tienda-dos', whatsapp: '987654321', usuario: 'tiendados', password: 'clave-segura' });
  await post({ action: 'registro_tienda', nombreTienda: 'T3', slug: 'tienda-tres', whatsapp: '987654321', usuario: 'tiendatres', password: 'clave-segura' });
  assert.match((await post({ action: 'registro_tienda', nombreTienda: 'T4', slug: 'tienda-cuatro', whatsapp: '987654321', usuario: 'tiendacuatro', password: 'clave-segura' })).error, /varias tiendas/);
});

test('portadas de la plantilla Principal: se guardan limpias', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  const r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana', bannerUrl: '/uploads/dulces-ana/a.webp',
    redes: { plantilla: 'principal', portadas: ['/uploads/dulces-ana/b.webp', 'javascript:alert(1)', 'https://x.com/c.webp', '"><img>', 5, '/uploads/x/d.webp', '/uploads/x/e.webp', '/uploads/x/f.webp', '/uploads/x/g.webp'],
      portada: { titulo: 'Hola'.repeat(40), texto: 'Rico', boton: 'Pedir', extra: 'x' } } });
  assert.equal(r.ok, true);
  const pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.deepEqual(pub.config.redes.portadas, ['/uploads/dulces-ana/b.webp', 'https://x.com/c.webp', '/uploads/x/d.webp', '/uploads/x/e.webp', '/uploads/x/f.webp']);
  assert.equal(pub.config.redes.portada.titulo.length, 60);
  assert.equal(pub.config.redes.portada.extra, undefined);
  assert.equal(pub.config.bannerUrl, '/uploads/dulces-ana/a.webp');
});

test('video propio de portada: solo MP4/WebM reales y se guarda en la config', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(64)]);
  let r = await post({ action: 'admin_upload_video', token: t, base64: 'data:video/mp4;base64,' + mp4.toString('base64') });
  assert.equal(r.ok, true);
  assert.match(r.url, /^\/uploads\/dulces-ana\/video_\w+\.mp4$/);
  const bad = await post({ action: 'admin_upload_video', token: t, base64: 'data:video/mp4;base64,' + Buffer.from('<html>hola</html>').toString('base64') });
  assert.equal(bad.ok, false);
  r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana', redes: { plantilla: 'principal', portada: { desfile: 'video', video: r.url } } });
  assert.equal(r.ok, true);
  let pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.match(pub.config.redes.portada.video, /^\/uploads\/dulces-ana\/video_/);
  r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana', redes: { plantilla: 'principal', portada: { video: '/uploads/otra-tienda/video_1.mp4' } } });
  pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.equal(pub.config.redes.portada.video, undefined);
});

test('video de portada por partes (videos grandes): se une en orden y valida el formato', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  const video = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), crypto.randomBytes(300)]);
  const a = video.subarray(0, 120), b = video.subarray(120);
  let r = await post({ action: 'admin_upload_video_part', token: t, offset: 0, total: video.length, base64: a.toString('base64') });
  assert.equal(r.ok, true);
  assert.match(r.id, /^[a-f0-9]{24}$/);
  const id = r.id;
  // parte fuera de orden: se rechaza
  r = await post({ action: 'admin_upload_video_part', token: t, id, offset: 5, base64: b.toString('base64') });
  assert.equal(r.ok, false);
  r = await post({ action: 'admin_upload_video_part', token: t, id, offset: 120, base64: b.toString('base64') });
  assert.equal(r.ok, true);
  assert.equal(r.recibido, video.length);
  r = await post({ action: 'admin_upload_video_part', token: t, id, fin: true });
  assert.equal(r.ok, true);
  assert.match(r.url, /^\/uploads\/dulces-ana\/video_\w+\.mp4$/);
  const bajado = fs.readFileSync(path.join(process.env.UPLOADS_DIR, 'dulces-ana', path.basename(r.url)));
  assert.equal(Buffer.compare(bajado, video), 0);
  // no es video, demasiado grande o id inventado: se rechaza
  r = await post({ action: 'admin_upload_video_part', token: t, offset: 0, total: 10, base64: Buffer.from('<html>hola</html>').toString('base64') });
  assert.equal(r.ok, false);
  r = await post({ action: 'admin_upload_video_part', token: t, offset: 0, total: 60 * 1024 * 1024, base64: a.toString('base64') });
  assert.equal(r.ok, false);
  r = await post({ action: 'admin_upload_video_part', token: t, id: '../../etc/passwd', fin: true });
  assert.equal(r.ok, false);
});

test('posición del video de portada en el celular: números acotados', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  let r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana',
    redes: { plantilla: 'principal', portada: { desfile: 'video', videoPos: { x: 150, y: -5, z: 999 } } } });
  assert.equal(r.ok, true);
  let pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.deepEqual(pub.config.redes.portada.videoPos, { x: 100, y: 0, z: 200 });
  r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana',
    redes: { plantilla: 'principal', portada: { desfile: 'video', videoPos: { x: '30.4', y: 'hola', z: 75 } } } });
  pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.deepEqual(pub.config.redes.portada.videoPos, { x: 30, y: 38, z: 75 });
});

test('portada de Desfile: solo modos conocidos y su imagen sin fondo', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  let r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana',
    redes: { plantilla: 'principal', figuras: { desfile: '/uploads/dulces-ana/crema.webp', otra: '/uploads/dulces-ana/x.webp' }, portada: { desfile: 'figura' } } });
  assert.equal(r.ok, true);
  let pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.equal(pub.config.redes.portada.desfile, 'figura');
  assert.deepEqual(pub.config.redes.figuras, { desfile: '/uploads/dulces-ana/crema.webp' });
  r = await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana', redes: { plantilla: 'principal', portada: { desfile: '<script>' } } });
  assert.equal(r.ok, true);
  pub = await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json();
  assert.equal(pub.config.redes.portada.desfile, undefined);
});

test('visitas: cuenta personas por día, ignora robots y solo la ve el super admin', async () => {
  const visita = (slug, ua) => fetch(`${B}/api`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': ua }, body: JSON.stringify({ action: 'visita', slug }) });
  const chrome = 'Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile';
  await visita('dulces-ana', chrome);
  await visita('dulces-ana', chrome);                          // misma persona: 2 vistas, 1 visitante
  await visita('dulces-ana', 'Mozilla/5.0 (iPhone) Safari/605');  // otra persona
  await visita('dulces-ana', 'WhatsApp/2.23 A');               // vista previa de WhatsApp: no cuenta
  await visita('no-existe-esta', chrome);                       // tienda inexistente: no se guarda
  await visita('_portada', chrome);
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  assert.match((await post({ action: 'sa_stats', token: t })).error, /Super Administrador/);
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  const r = await post({ action: 'sa_stats', token: sa });
  assert.equal(r.ok, true);
  const fila = r.visitas.porTienda.find((f) => f.slug === 'dulces-ana');
  assert.equal(fila.hoy, 2);
  assert.equal(fila.vistas_total, 3);
  assert.equal(r.visitas.porTienda.some((f) => f.slug === 'no-existe-esta'), false);
  assert.equal(r.visitas.portada.hoy, 1);
  assert.equal(r.visitas.dias.length, 30);
  assert.equal(r.visitas.dias[29].visitantes, 2);
  // Lo que ocupa Cataloko, separado de lo del resto del servidor
  assert.equal(typeof r.servidor.fotos.enUso, 'number');
  assert.equal(typeof r.servidor.fotos.eliminadas, 'number');
  assert.ok(r.servidor.fotos.enUso + r.servidor.fotos.eliminadas + r.servidor.fotos.sinUso <= r.servidor.fotos.bytes);
  assert.ok(r.servidor.programa > 0);
  assert.ok(r.servidor.memoria.total > 0 && r.servidor.baseDatos > 0 && r.servidor.disco.total > 0);
});

test('conectados ahora: cuenta pestañas abiertas y quién está en su panel', async () => {
  const pulso = (body, ua) => fetch(`${B}/api`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': ua }, body: JSON.stringify({ action: 'pulso', ...body }) });
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  await pulso({ slug: 'dulces-ana', pestana: 'a1' }, 'Mozilla/5.0 Chrome/130');
  await pulso({ slug: 'dulces-ana', pestana: 'a1' }, 'Mozilla/5.0 Chrome/130');      // la misma pestaña otra vez
  await pulso({ slug: 'dulces-ana', pestana: 'b2' }, 'Mozilla/5.0 Safari/605');
  await pulso({ slug: '_portada', pestana: 'c3' }, 'Mozilla/5.0 Firefox/130');
  await pulso({ slug: '_panel', pestana: 'd4', token: t }, 'Mozilla/5.0 Chrome/130');
  await pulso({ slug: '_panel', pestana: 'e5', token: 'falso' }, 'Mozilla/5.0 Chrome/130'); // sin sesión válida: cuenta como portada
  await pulso({ slug: 'dulces-ana', pestana: 'f6' }, 'Googlebot/2.1');                // robot: no cuenta
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  const r = await post({ action: 'sa_online', token: sa });
  assert.equal(r.enLinea.total, 5);
  assert.equal(r.enLinea.portada, 2);
  assert.deepEqual(r.enLinea.porTienda, [{ slug: 'dulces-ana', nombre: 'Dulces Ana', n: 2 }]);
  assert.deepEqual(r.enLinea.enPanel, [{ usuario: 'dulcesana', rol: 'TIENDA', slug: 'dulces-ana' }]);
  assert.match((await post({ action: 'sa_online', token: t })).error, /Super Administrador/);
});

test('límites por tienda: productos y espacio; solo el super admin los cambia', async () => {
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  assert.match((await post({ action: 'sa_set_limits', token: t, slug: 'dulces-ana', limiteMb: 999, limiteProductos: 999 })).error, /Super Administrador/);
  const datos = await post({ action: 'admin_get_data', token: t });
  assert.equal(datos.uso.limiteMb, 100);
  assert.equal(datos.uso.limiteProductos, 100);
  // Límite de productos = los que ya tiene: no deja crear otro, pero sí editar
  const primero = await post({ action: 'admin_save_product', token: t, nombre: 'Primero', precio: 1 });
  assert.equal(primero.ok, true);
  assert.equal(primero.uso.productos, datos.productos.length + 1);
  const n = datos.productos.length + 1;
  assert.equal((await post({ action: 'sa_set_limits', token: sa, slug: 'dulces-ana', limiteMb: 1, limiteProductos: n })).ok, true);
  const nuevo = await post({ action: 'admin_save_product', token: t, nombre: 'Uno más', precio: 1 });
  assert.equal(nuevo.ok, false);
  assert.equal(nuevo.limite, 'productos');
  assert.match(nuevo.error, /WhatsApp/);
  assert.equal((await post({ action: 'admin_save_product', token: t, idProd: primero.id, nombre: 'Editado', precio: 2 })).ok, true);
  // Límite de espacio: 1 MB; una foto grande no entra
  const sharp = (await import('sharp')).default;
  const big = await sharp({ create: { width: 3000, height: 3000, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 60 } } }).jpeg({ quality: 95 }).toBuffer();
  const up = await post({ action: 'admin_upload_image', token: t, base64: 'data:image/jpeg;base64,' + big.toString('base64'), prefix: 'prod' });
  assert.equal(up.ok, false);
  assert.equal(up.limite, 'espacio');
  // Uso por tienda para el super admin
  const u = await post({ action: 'sa_usage', token: sa });
  assert.equal(u.uso['dulces-ana'].limiteMb, 1);
  assert.equal((await post({ action: 'sa_set_limits', token: sa, slug: 'dulces-ana', limiteMb: 0, limiteProductos: 5 })).ok, false);
  await post({ action: 'sa_set_limits', token: sa, slug: 'dulces-ana', limiteMb: 100, limiteProductos: 100 });
  assert.equal((await post({ action: 'admin_save_product', token: t, nombre: 'Ya puedo', precio: 1 })).ok, true);
});

test('seguridad: claves cortas, acciones raras del super admin y dirección del sitio', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  // Claves de menos de 8 caracteres: no
  assert.match((await post({ action: 'sa_create_store', token: sa, slug: 'corta', nombreTienda: 'Corta', usuario: 'corta1', password: '1234', whatsapp: '987654321' })).error, /8 caracteres/);
  assert.match((await post({ action: 'sa_update_password', token: sa, idUsuario: 'USR-1', nuevaPassword: '12345' })).error, /8 caracteres/);
  // Nombres de propiedades internas de JavaScript no se ejecutan como acciones
  for (const a of ['sa___proto__', 'sa_constructor', 'sa_toString', 'sa_hasOwnProperty']) {
    assert.match((await post({ action: a, token: sa })).error, /desconocida/);
  }
  // Una tienda no puede actuar sobre otra aunque envíe su slug
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  const ajeno = await post({ action: 'admin_save_config', token: t, slug: 'mi-tienda', nombre: 'HACK' });
  assert.equal(ajeno.ok, true); // se guarda… pero en SU tienda, nunca en la ajena
  assert.notEqual((await db.query("SELECT nombre FROM tiendas WHERE slug = 'mi-tienda'")).rows[0].nombre, 'HACK');
  assert.equal((await db.query("SELECT nombre FROM tiendas WHERE slug = 'dulces-ana'")).rows[0].nombre, 'HACK');
  // Usuario inexistente y clave mala: mismo mensaje
  const a = await post({ action: 'login', usuario: 'no-existe-nadie', password: 'x' });
  const b = await post({ action: 'login', usuario: 'dulcesana', password: 'mala-clave' });
  assert.equal(a.error, b.error);
  // Dirección del sitio: un Host malicioso no se copia en la vista previa
  const html = await (await fetch(`${B}/dulces-ana`, { headers: { host: 'evil.com"><script>x</script>' } })).text();
  assert.equal(html.includes('<script>x</script>'), false);
  assert.equal(html.includes('evil.com"'), false);
});

test('ocultar una tienda de la portada: sigue abriendo por su enlace', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  const enVitrina = async () => (await (await fetch(`${B}/api/vitrina`)).json()).tiendas.some((t) => t.config.slug === 'dulces-ana');
  assert.equal(await enVitrina(), true);
  assert.equal((await post({ action: 'sa_set_vitrina', token: sa, slug: 'dulces-ana', visible: false })).ok, true);
  assert.equal(await enVitrina(), false);
  assert.equal((await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json()).ok, true);
  const lista = await post({ action: 'sa_list_stores', token: sa });
  assert.equal(lista.cuentas.find((c) => c.slug === 'dulces-ana').enVitrina, false);
  const t = (await post({ action: 'login', usuario: 'dulcesana', password: 'clave-segura' })).token;
  assert.match((await post({ action: 'sa_set_vitrina', token: t, slug: 'dulces-ana', visible: true })).error, /Super Administrador/);
  await post({ action: 'sa_set_vitrina', token: sa, slug: 'dulces-ana', visible: true });
  // Créditos de fotos: texto plano
  await post({ action: 'admin_save_config', token: t, nombre: 'Dulces Ana', redes: { creditos: 'Fotos: <b>Ana</b> / CC BY 4.0' } });
  assert.equal((await (await fetch(`${B}/api/tienda?slug=dulces-ana`)).json()).config.redes.creditos, 'Fotos: bAna/b / CC BY 4.0');
});

test('cambiar la URL de una tienda: datos, fotos, sesión y enlace viejo', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  await post({ action: 'sa_create_store', token: sa, slug: 'url-vieja', nombreTienda: 'Url Vieja', usuario: 'urlvieja', password: 'clave-segura', whatsapp: '987654321' });
  const t = (await post({ action: 'login', usuario: 'urlvieja', password: 'clave-segura' })).token;
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await post({ action: 'admin_upload_image', token: t, base64: png, prefix: 'prod' });
  await post({ action: 'admin_save_product', token: t, nombre: 'Gorra', precio: 20, imagenes: [up.url] });
  await post({ action: 'admin_save_config', token: t, nombre: 'Url Vieja', logoUrl: up.url, redes: { figura: up.url } });
  // Solo el super admin; no se puede usar una URL ocupada ni reservada
  assert.match((await post({ action: 'sa_change_slug', token: t, slug: 'url-vieja', nuevoSlug: 'otra' })).error, /Super Administrador/);
  assert.match((await post({ action: 'sa_change_slug', token: sa, slug: 'url-vieja', nuevoSlug: 'mi-tienda' })).error, /Ya existe/);
  assert.match((await post({ action: 'sa_change_slug', token: sa, slug: 'url-vieja', nuevoSlug: 'admin' })).error, /reservada/);
  const r = await post({ action: 'sa_change_slug', token: sa, slug: 'url-vieja', nuevoSlug: 'Url Nueva' });
  assert.equal(r.slug, 'url-nueva');
  const pub = await (await fetch(`${B}/api/tienda?slug=url-nueva`)).json();
  const foto = up.url.replace('/url-vieja/', '/url-nueva/');
  assert.equal(pub.productos[0].imagenes[0], foto);
  assert.equal(pub.config.logoUrl, foto);
  assert.equal(pub.config.redes.figura, foto);
  assert.ok(fs.existsSync(path.join(process.env.UPLOADS_DIR, 'url-nueva', path.basename(foto))));
  // La dueña sigue con su sesión y ve su tienda en la nueva URL
  assert.equal((await post({ action: 'admin_get_data', token: t })).config.slug, 'url-nueva');
  // El enlace viejo lleva a la nueva dirección
  assert.equal((await (await fetch(`${B}/api/tienda?slug=url-vieja`)).json()).movedTo, 'url-nueva');
  const res = await fetch(`${B}/url-vieja?x=1`, { redirect: 'manual' });
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('location'), '/url-nueva?x=1');
});

test('Google: robots.txt, sitemap, 404 reales, panel fuera del índice y datos estructurados', async () => {
  // Verificación de Google Search Console: el archivo de la raíz se entrega tal cual
  const gv = await fetch(`${B}/googled32c12a382fa0c9f.html`);
  assert.equal(gv.status, 200);
  assert.equal(await gv.text(), 'google-site-verification: googled32c12a382fa0c9f.html');
  assert.equal((await fetch(`${B}/google0000000000000000.html`)).status, 404);
  // Portada: datos de la marca Cataloko (WebSite y Organization) para que Google reconozca el nombre
  const home = await (await fetch(`${B}/`)).text();
  assert.match(home, /"@type":"WebSite","name":"Cataloko"/);
  assert.match(home, /"@type":"Organization","name":"Cataloko"/);
  assert.match(home, /<meta name="description" content="Cataloko: /);
  const robots = await fetch(`${B}/robots.txt`);
  assert.match(robots.headers.get('content-type'), /text\/plain/);
  assert.match(await robots.text(), /Sitemap: http:\/\/127\.0\.0\.1:\d+\/sitemap\.xml/);
  const sm = await (await fetch(`${B}/sitemap.xml`)).text();
  assert.match(sm, /<loc>http:\/\/127\.0\.0\.1:\d+\/mi-tienda<\/loc>|<loc>http:\/\/127\.0\.0\.1:\d+\/url-nueva<\/loc>/);
  assert.doesNotMatch(sm, /\/url-vieja/);
  const no = await fetch(`${B}/tienda-que-no-existe`);
  assert.equal(no.status, 404);
  assert.match(await no.text(), /<meta name="robots" content="noindex">/);
  assert.equal((await fetch(`${B}/algo/raro`)).status, 404);
  const admin = await fetch(`${B}/admin`);
  assert.equal(admin.status, 200);
  assert.equal(admin.headers.get('x-robots-tag'), 'noindex');
  const html = await (await fetch(`${B}/url-nueva`)).text();
  assert.doesNotMatch(html, /noindex/);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">(.+?)<\/script>/g)].map((m) => JSON.parse(m[1]));
  assert.equal(ld[0]['@type'], 'Store');
  assert.equal(ld[1].itemListElement[0].item.name, 'Gorra');
  assert.equal(ld[1].itemListElement[0].item.offers.price, '20.00');
  assert.match(html, /<article><a href="\/url-nueva\?producto=[^"]+"><h3>Gorra<\/h3><\/a><p>S\/ 20\.00<\/p>/);
  // Un texto de la tienda no puede romper la etiqueta <script>
  const t = (await post({ action: 'login', usuario: 'urlvieja', password: 'clave-segura' })).token;
  await post({ action: 'admin_save_config', token: t, nombre: 'Url Nueva', slogan: '</script><script>alert(1)</script>' });
  const html2 = await (await fetch(`${B}/url-nueva`)).text();
  assert.doesNotMatch(html2, /<script>alert/);
});

test('cada plantilla guarda su propia imagen sin fondo', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  await post({ action: 'sa_create_store', token: sa, slug: 'figuras', nombreTienda: 'Figuras', usuario: 'figuras', password: 'clave-segura', whatsapp: '987654321' });
  const t = (await post({ action: 'login', usuario: 'figuras', password: 'clave-segura' })).token;
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const up = await post({ action: 'admin_upload_image', token: t, base64: png, prefix: 'figura' });
  const r = await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'grano', figuras: { grano: up.url, arco: 'javascript:alert(1)', otra: up.url } } });
  assert.ok(r.ok);
  const redes = (await (await fetch(`${B}/api/tienda?slug=figuras`)).json()).config.redes;
  assert.deepEqual(redes.figuras, { grano: up.url }); // solo plantillas conocidas y direcciones válidas
  // La foto cuenta como usada (no se mueve a eliminadas)
  assert.equal((await post({ action: 'admin_get_data', token: t })).uso.fotos, 1);
});

test('la imagen sin fondo se recorta: sin borde transparente', async () => {
  const t = (await post({ action: 'login', usuario: 'figuras', password: 'clave-segura' })).token;
  const sharp = (await import('sharp')).default;
  // Un cuadrado rojo de 100 px en el centro de un lienzo transparente de 600 px
  const rojo = await sharp({ create: { width: 100, height: 100, channels: 4, background: '#ff0000' } }).png().toBuffer();
  const png = await sharp({ create: { width: 600, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: rojo, left: 250, top: 250 }]).png().toBuffer();
  const up = await post({ action: 'admin_upload_image', token: t, base64: 'data:image/png;base64,' + png.toString('base64'), prefix: 'figura' });
  assert.ok(up.ok, up.error);
  const meta = await sharp(path.join(process.env.UPLOADS_DIR, 'figuras', path.basename(up.url))).metadata();
  assert.equal(meta.width, 100);
  assert.equal(meta.height, 100);
});

test('colores propios de cada plantilla: solo plantillas conocidas y colores válidos', async () => {
  const t = (await post({ action: 'login', usuario: 'figuras', password: 'clave-segura' })).token;
  const r = await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'atelier', tplColores: {
    atelier: { fondo: '#AABBCC', oscuro: 'red', 'mal-clave': '#000000' }, inventada: { fondo: '#000000' }, grano: 'x', foco: { verde: '#123456' }
  } } });
  assert.ok(r.ok);
  const redes = (await (await fetch(`${B}/api/tienda?slug=figuras`)).json()).config.redes;
  assert.deepEqual(redes.tplColores, { atelier: { fondo: '#aabbcc' }, foco: { verde: '#123456' } });
});

test('plantilla premium: solo si el super administrador la habilita para la tienda', async () => {
  const sa = (await post({ action: 'login', usuario: 'admin', password: 'clave-admin' })).token;
  const t = (await post({ action: 'login', usuario: 'figuras', password: 'clave-segura' })).token;
  const config = async () => (await (await fetch(`${B}/api/tienda?slug=figuras`)).json()).config;
  await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'arco' } });
  // Sin premium: no se puede guardar, se queda con la que tenía
  assert.ok((await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'giro' } })).ok);
  assert.equal((await config()).premium, false);
  assert.equal((await config()).redes.plantilla, 'arco');
  await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'desfile' } });
  assert.equal((await config()).redes.plantilla, 'arco');
  // La tienda no puede darse premium a sí misma
  assert.match((await post({ action: 'sa_set_premium', token: t, slug: 'figuras', premium: true })).error, /Super Administrador/);
  // El super administrador la habilita
  assert.equal((await post({ action: 'sa_set_premium', token: sa, slug: 'figuras', premium: true })).ok, true);
  assert.equal((await post({ action: 'sa_list_stores', token: sa })).cuentas.find((c) => c.slug === 'figuras').premium, true);
  await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'giro', tplColores: { giro: { boton: '#AA7744' } } } });
  const c = await config();
  assert.equal(c.premium, true);
  assert.equal(c.redes.plantilla, 'giro');
  assert.deepEqual(c.redes.tplColores, { giro: { boton: '#aa7744' } });
  // Se le quita: la página vuelve a otra plantilla (lo decide la web), y ya no puede volver a guardarla
  await post({ action: 'sa_set_premium', token: sa, slug: 'figuras', premium: false });
  assert.equal((await config()).premium, false);
  await post({ action: 'admin_save_config', token: t, nombre: 'Figuras', redes: { plantilla: 'giro' } });
  assert.equal((await config()).redes.plantilla, 'principal');
  assert.equal((await post({ action: 'sa_set_premium', token: sa, slug: 'no-existe', premium: true })).ok, false);
});

test('migración 015: /prueba estrena Relato con fotos nuevas y videos, sin tocar Sabores ni borrar fotos', async () => {
  const mig = (await import('../migrations/015_prueba_relato.js')).default;
  const up = fs.mkdtempSync(path.join(os.tmpdir(), 'cataloko-015-'));
  await db.query('BEGIN');
  try {
    await db.query(`INSERT INTO tiendas (slug, nombre, banner_url, redes) VALUES ('prueba', 'Sabores', '/uploads/prueba/banner.webp',
      '{"plantilla":"atelier","portadas":["/uploads/prueba/b2.webp"],"portada":{"titulo":"Hola"}}')`);
    await db.query("INSERT INTO tiendas (slug, nombre, redes) VALUES ('sabores-artesanales-l-s', 'Sabores', '{\"plantilla\":\"principal\"}')");
    await db.query(`INSERT INTO productos (id, slug, nombre, imagenes) VALUES
      ('PROD-1796145154149-p', 'prueba', 'Uvachado', '["/uploads/prueba/u1.webp"]'),
      ('PROD-1796145154149', 'sabores-artesanales-l-s', 'Uvachado', '["/uploads/sabores-artesanales-l-s/u1.webp"]')`);
    const antes = JSON.stringify((await db.query("SELECT * FROM productos WHERE slug = 'sabores-artesanales-l-s'")).rows);
    await mig(db, { uploadsDir: up });
    const t = (await db.query("SELECT banner_url, redes FROM tiendas WHERE slug = 'prueba'")).rows[0];
    assert.equal(t.redes.plantilla, 'relato');
    assert.equal(t.redes.portada.titulo, 'Hola'); // lo que la tienda escribió se conserva
    assert.equal(t.redes.portada.video, '/uploads/prueba/video_sabores-portada.mp4');
    assert.equal(t.banner_url, '/uploads/prueba/portada_sabores.webp');
    assert.deepEqual(t.redes.portadas, ['/uploads/prueba/portada_rioja.webp', '/uploads/prueba/banner.webp', '/uploads/prueba/b2.webp']);
    for (const f of ['video_sabores-portada.mp4', 'portada_sabores.webp', 'portada_sabores-w500.webp', 'portada_rioja-w900.webp']) {
      assert.ok(fs.existsSync(path.join(up, 'prueba', f)), f);
    }
    const p = (await db.query("SELECT imagenes, video FROM productos WHERE id = 'PROD-1796145154149-p'")).rows[0];
    assert.equal(p.video, '/assets/demo/sabores/sabores-p02.mp4');
    assert.equal(p.imagenes[0], '/assets/demo/sabores/sabores-p02-a.webp');
    assert.equal(p.imagenes.at(-1), '/uploads/prueba/u1.webp'); // la foto de antes queda detrás
    for (const u of [p.video, ...p.imagenes.slice(0, -1)]) assert.ok(fs.existsSync(new URL(`../..${u}`, import.meta.url)), u);
    assert.equal(JSON.stringify((await db.query("SELECT * FROM productos WHERE slug = 'sabores-artesanales-l-s'")).rows), antes);
    assert.equal((await db.query("SELECT redes->>'plantilla' p FROM tiendas WHERE slug = 'sabores-artesanales-l-s'")).rows[0].p, 'principal');
    await mig(db, { uploadsDir: up }); // una segunda vez no hace nada
    assert.equal((await db.query("SELECT jsonb_array_length(imagenes) n FROM productos WHERE id = 'PROD-1796145154149-p'")).rows[0].n, 4);
    // La API entrega el video del producto
    await db.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ('USR-T015', 'prueba', 'TIENDA', 'u015', 'x')");
    await db.query('COMMIT');
    const r = await (await fetch(`${B}/api/tienda?slug=prueba`)).json();
    assert.equal(r.productos[0].video, '/assets/demo/sabores/sabores-p02.mp4');
  } finally {
    await db.query('ROLLBACK').catch(() => {});
    await db.query("DELETE FROM usuarios WHERE id = 'USR-T015'");
    await db.query("DELETE FROM productos WHERE slug IN ('prueba', 'sabores-artesanales-l-s')");
    await db.query("DELETE FROM tiendas WHERE slug IN ('prueba', 'sabores-artesanales-l-s')");
    fs.rmSync(up, { recursive: true, force: true });
  }
});

test('migración 016: /prueba cambia el cacao de IA por fotos reales y estrena videos -v2', async () => {
  const mig = (await import('../migrations/016_prueba_cacao_real.js')).default;
  const up = fs.mkdtempSync(path.join(os.tmpdir(), 'cataloko-016-'));
  const A = '/assets/demo/sabores/sabores-';
  try {
    await db.query(`INSERT INTO tiendas (slug, nombre, banner_url, redes) VALUES ('prueba', 'Sabores', '/uploads/prueba/portada_sabores.webp',
      '{"plantilla":"relato","portada":{"titulo":"Hola","video":"/uploads/prueba/video_sabores-portada.mp4"}}')`);
    await db.query("INSERT INTO tiendas (slug, nombre, redes) VALUES ('sabores-artesanales-l-s', 'Sabores', '{}')");
    await db.query(`INSERT INTO productos (id, slug, nombre, imagenes, video) VALUES
      ('PROD-1797195579905611-p', 'prueba', 'Bombón', $1, '${A}p09.mp4'),
      ('PROD-1797195579905611', 'sabores-artesanales-l-s', 'Bombón', '["/uploads/sabores-artesanales-l-s/b.webp"]', '')`,
    [JSON.stringify([`${A}p09-a.webp`, `${A}p09-b.webp`, `${A}amb-cacao-fruto.webp`, '/uploads/prueba/b.webp'])]);
    const antes = JSON.stringify((await db.query("SELECT * FROM productos WHERE slug = 'sabores-artesanales-l-s'")).rows);
    await mig(db, { uploadsDir: up });
    await mig(db, { uploadsDir: up }); // repetir no cambia nada
    const t = (await db.query("SELECT banner_url, redes FROM tiendas WHERE slug = 'prueba'")).rows[0];
    assert.equal(t.banner_url, '/uploads/prueba/portada_sabores-v2.webp');
    assert.equal(t.redes.portada.video, '/uploads/prueba/video_sabores-portada-v2.mp4');
    assert.equal(t.redes.portada.titulo, 'Hola');
    for (const f of ['video_sabores-portada-v2.mp4', 'portada_sabores-v2.webp', 'portada_sabores-v2-w160.webp', 'portada_sabores-v2-w900.webp']) {
      assert.ok(fs.existsSync(path.join(up, 'prueba', f)), f);
    }
    const p = (await db.query("SELECT imagenes, video FROM productos WHERE id = 'PROD-1797195579905611-p'")).rows[0];
    assert.equal(p.video, `${A}p09-v2.mp4`);
    assert.deepEqual(p.imagenes, [`${A}p09-a.webp`, `${A}p09-b-v2.webp`, `${A}real-abierto.webp`, '/uploads/prueba/b.webp']);
    for (const u of [p.video, ...p.imagenes.slice(0, -1)]) assert.ok(fs.existsSync(new URL(`../..${u}`, import.meta.url)), u);
    assert.equal(JSON.stringify((await db.query("SELECT * FROM productos WHERE slug = 'sabores-artesanales-l-s'")).rows), antes);
  } finally {
    await db.query("DELETE FROM productos WHERE slug IN ('prueba', 'sabores-artesanales-l-s')");
    await db.query("DELETE FROM tiendas WHERE slug IN ('prueba', 'sabores-artesanales-l-s')");
    fs.rmSync(up, { recursive: true, force: true });
  }
});

test('migración 014: columna de video y /prueba recupera nombre y logo de Sabores', async () => {
  const sql = fs.readFileSync(new URL('../migrations/014_video_producto_y_sabores.sql', import.meta.url), 'utf8');
  assert.match(sql, /ADD COLUMN IF NOT EXISTS video/);
  assert.match(sql, /WHERE p\.slug = 'prueba' AND o\.slug = 'sabores-artesanales-l-s'/);
  assert.doesNotMatch(sql, /DELETE/i);
});

test('migración 013: el logo nuevo solo cambia en la tienda /prueba', async () => {
  const sql = fs.readFileSync(new URL('../migrations/013_prueba_logo.sql', import.meta.url), 'utf8');
  assert.match(sql, /WHERE slug = 'prueba';/);
  const m = sql.match(/'(\/assets\/demo\/prueba\/[\w-]+\.webp)'/);
  assert.ok(m && fs.existsSync(new URL(`../..${m[1]}`, import.meta.url)), 'el logo existe en el repo');
});

test('migración 012: solo cambia el nombre de la tienda /prueba', async () => {
  const sql = fs.readFileSync(new URL('../migrations/012_prueba_nombre.sql', import.meta.url), 'utf8');
  assert.match(sql, /SET nombre = 'Prueba'.* WHERE slug = 'prueba';/);
});

test('migración 011: Dulce Aurora pasa a /dulce-aurora y /prueba es copia de Sabores sin tocar el original', async () => {
  const mig = (await import('../migrations/011_dulce_aurora_y_prueba.js')).default;
  const up = fs.mkdtempSync(path.join(os.tmpdir(), 'cataloko-011-'));
  for (const [d, f] of [['prueba', 'prod_a.webp'], ['sabores-artesanales-l-s', 'prod_b.webp'], ['sabores-artesanales-l-s', 'logo.webp']]) {
    fs.mkdirSync(path.join(up, d), { recursive: true });
    fs.writeFileSync(path.join(up, d, f), f);
  }
  const foto = (s, f) => JSON.stringify([`/uploads/${s}/${f}`]);
  const leer = async (slug) => JSON.stringify((await db.query(`SELECT t.*, (SELECT json_agg(x ORDER BY x.id) FROM productos x WHERE x.slug = t.slug) prods,
      (SELECT json_agg(x ORDER BY x.id) FROM categorias x WHERE x.slug = t.slug) cats FROM tiendas t WHERE t.slug = $1`, [slug])).rows[0]);
  await db.query('BEGIN');
  try {
    await db.query("INSERT INTO tiendas (slug, nombre, whatsapp) VALUES ('prueba', 'Dulce Aurora', '51900000001')");
    await db.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ('USR-T011', 'prueba', 'TIENDA', 'u011', 'hash-prueba')");
    await db.query("INSERT INTO productos (id, slug, nombre, imagenes) VALUES ('P-A', 'prueba', 'Torta', $1)", [foto('prueba', 'prod_a.webp')]);
    await db.query("INSERT INTO tiendas (slug, nombre, whatsapp, logo_url, en_vitrina) VALUES ('sabores-artesanales-l-s', 'Sabores', '51900000002', '/uploads/sabores-artesanales-l-s/logo.webp', true)");
    await db.query("INSERT INTO categorias (id, slug, nombre) VALUES ('C-B', 'sabores-artesanales-l-s', 'Panes')");
    await db.query("INSERT INTO productos (id, slug, nombre, id_cat, imagenes) VALUES ('P-B', 'sabores-artesanales-l-s', 'Pan', 'C-B', $1)", [foto('sabores-artesanales-l-s', 'prod_b.webp')]);
    const antes = await leer('sabores-artesanales-l-s');
    await mig(db, { uploadsDir: up });
    assert.equal(await leer('sabores-artesanales-l-s'), antes, 'la tienda original queda igual');
    const da = (await db.query("SELECT imagenes FROM productos WHERE slug = 'dulce-aurora'")).rows;
    assert.deepEqual(da.map((r) => r.imagenes), [['/uploads/dulce-aurora/prod_a.webp']]);
    assert.equal((await db.query("SELECT slug FROM usuarios WHERE id = 'USR-T011'")).rows[0].slug, 'dulce-aurora');
    const t = (await db.query("SELECT * FROM tiendas WHERE slug = 'prueba'")).rows[0];
    assert.equal(t.nombre, 'Sabores');
    assert.equal(t.logo_url, '/uploads/prueba/logo.webp');
    assert.equal(t.whatsapp, '51900000001'); // los pedidos de prueba no llegan a la dueña de Sabores
    assert.equal(t.en_vitrina, false);
    const p = (await db.query("SELECT id, id_cat, imagenes FROM productos WHERE slug = 'prueba'")).rows;
    assert.deepEqual(p, [{ id: 'P-B-p', id_cat: 'C-B-p', imagenes: ['/uploads/prueba/prod_b.webp'] }]);
    assert.equal((await db.query("SELECT password_hash FROM usuarios WHERE usuario = 'prueba'")).rows[0].password_hash, 'hash-prueba');
    // Fotos: todo copiado, nada borrado
    for (const f of ['dulce-aurora/prod_a.webp', 'prueba/prod_a.webp', 'prueba/prod_b.webp', 'prueba/logo.webp', 'sabores-artesanales-l-s/prod_b.webp', 'sabores-artesanales-l-s/logo.webp']) {
      assert.ok(fs.existsSync(path.join(up, f)), f);
    }
    await mig(db, { uploadsDir: up }); // una segunda vez no hace nada
    assert.equal((await db.query("SELECT count(*)::int n FROM tiendas WHERE slug IN ('prueba', 'dulce-aurora')")).rows[0].n, 2);
  } finally {
    await db.query('ROLLBACK');
    fs.rmSync(up, { recursive: true, force: true });
  }
});

test('migración 010: fotos nuevas de /prueba van primero y conservan las anteriores', async () => {
  const fs = await import('node:fs/promises');
  const sql = await fs.readFile(new URL('../migrations/010_dulce_aurora_fotos.sql', import.meta.url), 'utf8');
  assert.match(sql, /productos\.slug = 'prueba'/);
  assert.match(sql, /jsonb_build_array\(f\.ruta\) \|\| productos\.imagenes/); // no borra las fotos que ya había
  const rutas = [...sql.matchAll(/'(\/assets\/demo\/prueba\/[\w-]+\.webp)'/g)].map((m) => m[1]);
  assert.equal(rutas.length, 6);
  for (const r of rutas) await fs.access(new URL(`../..${r}`, import.meta.url)); // la foto existe en el repo
});

test('migración 009: el logo nuevo solo cambia en la tienda /cafe', async () => {
  const fs = await import('node:fs/promises');
  const sql = await fs.readFile(new URL('../migrations/009_cafe_logo.sql', import.meta.url), 'utf8');
  assert.match(sql, /WHERE slug = 'cafe';/);
  const m = sql.match(/'(\/assets\/demo\/cafe\/[\w-]+\.webp)'/);
  assert.ok(m, 'la migración apunta a un logo en /assets/demo/cafe/');
  await fs.access(new URL(`../..${m[1]}`, import.meta.url)); // el logo existe en el repo
});

test('migración 008: fotos de la tienda de ejemplo /cafe solo cambian en esa tienda', async () => {
  const fs = await import('node:fs/promises');
  const sql = await fs.readFile(new URL('../migrations/008_cafe_fotos_reales.sql', import.meta.url), 'utf8');
  assert.match(sql, /productos\.slug = 'cafe'/);
  for (const m of sql.matchAll(/'(\/assets\/demo\/cafe\/[\w-]+\.webp)'/g)) {
    await fs.access(new URL(`../..${m[1]}`, import.meta.url)); // la foto existe en el repo
  }
  assert.equal([...sql.matchAll(/\/assets\/demo\/cafe\//g)].length, 8);
});
