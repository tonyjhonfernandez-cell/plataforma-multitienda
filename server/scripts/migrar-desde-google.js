// Copia una sola vez (se puede repetir) los datos de Google Sheets + fotos de Drive al servidor.
//
// Uso (en el servidor):  EXPORT_URL=https://script.google.com/macros/s/.../exec EXPORT_TOKEN=xxxx node scripts/migrar-desde-google.js
//
// - Lee todo con la acción "exportAll" de Apps Script (protegida con EXPORT_TOKEN).
// - Descarga cada foto de Drive y la guarda en el disco (UPLOADS_DIR) con sus tamaños.
// - Repetirlo no duplica nada: actualiza tiendas y usuarios, y deja productos/categorías de cada
//   tienda igual que en Sheets (así se puede ejecutar de nuevo justo antes del cambio final).
// - Las claves se copian tal cual (no se pueden descifrar): cada usuario pasa a argon2 al iniciar sesión.
import fs from 'node:fs/promises';
import path from 'node:path';
import pg from 'pg';
import { CONFIG } from '../src/config.js';
import { guardarImagen } from '../src/images.js';
import { migrate } from './migrate.js';
import { normalizarSlug, normalizarWhatsapp, numero, colorHex } from '../src/util.js';

const EXPORT_URL = process.env.EXPORT_URL;
const EXPORT_TOKEN = process.env.EXPORT_TOKEN;
const ARCHIVO = process.env.EXPORT_FILE; // alternativa: JSON ya descargado
const ESPEJO = process.argv.includes('--espejo'); // también borra tiendas que ya no existen en Sheets

const log = (...a) => console.log(...a);
const json = (s, def) => { if (s && typeof s === 'object') return s; try { return JSON.parse(s); } catch (e) { return def; } };
const iso = (v) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString(); };

async function leerExportacion() {
  if (ARCHIVO) return JSON.parse(await fs.readFile(ARCHIVO, 'utf8'));
  if (!EXPORT_URL || !EXPORT_TOKEN) throw new Error('Faltan EXPORT_URL y EXPORT_TOKEN.');
  const u = new URL(EXPORT_URL);
  u.searchParams.set('action', 'exportAll');
  u.searchParams.set('token', EXPORT_TOKEN);
  const res = await fetch(u, { redirect: 'follow' });
  const text = await res.text();
  const data = json(text, null);
  if (!data) throw new Error('Apps Script no devolvió datos. ¿Publicaste la nueva versión del Code.gs?');
  if (!data.ok && /autorizado/i.test(data.error || '')) {
    throw new Error('Apps Script respondió "No autorizado": la clave no coincide con EXPORT_TOKEN.\n' +
      '  Revisa en Apps Script → ⚙️ Configuración del proyecto → Propiedades de script que el nombre sea EXPORT_TOKEN\n' +
      '  (sin espacios) y que el valor sea exactamente la misma clave, sin espacios al inicio ni al final.');
  }
  if (!data.ok) throw new Error('Apps Script respondió: ' + (data.error || 'error'));
  return data;
}

/* ---------- Fotos de Drive → disco ---------- */
const driveId = (url) => (String(url || '').match(/^https:\/\/lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]+)/) || [])[1];
const fallidas = [];
const memo = new Map();

async function traerFoto(slug, url, { nitida = false } = {}) {
  const id = driveId(url);
  if (!id) return url; // ya es local o es otra dirección: se deja igual
  const key = `${slug}/${id}`;
  if (memo.has(key)) return memo.get(key);
  const nombre = `drive_${id}`;
  const ruta = `/uploads/${slug}/${nombre}.webp`;
  try {
    await fs.access(path.join(CONFIG.uploadsDir, slug, `${nombre}.webp`)); // ya descargada antes
  } catch (e) {
    let buf = null;
    for (const variante of ['=w2000', '=s0', '']) {
      try {
        const r = await fetch(`https://lh3.googleusercontent.com/d/${id}${variante}`, { redirect: 'follow' });
        const type = r.headers.get('content-type') || '';
        if (r.ok && type.startsWith('image/')) { buf = Buffer.from(await r.arrayBuffer()); break; }
      } catch (err) {}
    }
    if (!buf) { fallidas.push({ slug, url }); memo.set(key, url); return url; }
    await guardarImagen(slug, buf, { nombre, nitida });
    log(`  foto ${slug}: ${id}`);
  }
  memo.set(key, ruta);
  return ruta;
}

async function main() {
  const data = await leerExportacion();
  log(`Exportación recibida: ${data.usuarios.length} usuarios, ${data.config.length} tiendas, ${data.categorias.length} categorías, ${data.productos.length} productos.`);

  const client = new pg.Client({ connectionString: CONFIG.databaseUrl });
  await client.connect();
  await migrate(client, log);

  // 1) Preparar filas (y descargar fotos) antes de tocar la base
  const tiendas = [];
  for (const c of data.config) {
    const slug = normalizarSlug(c.Slug_Tienda);
    if (!slug || slug === 'master') continue;
    const redes = json(c.Redes_JSON, {}) || {};
    if (redes.fondo && redes.fondo.url) redes.fondo.url = await traerFoto(slug, redes.fondo.url);
    if (redes.pago && redes.pago.qr) redes.pago.qr = await traerFoto(slug, redes.pago.qr, { nitida: true });
    tiendas.push({
      slug,
      nombre: String(c.Nombre_Tienda || slug),
      slogan: String(c.Slogan || ''),
      logo: await traerFoto(slug, c.Logo_URL),
      banner: await traerFoto(slug, c.Banner_URL),
      cp: colorHex(c.Color_Primario, '#0F4C81'),
      ca: colorHex(c.Color_Acento, '#E11D48'),
      cf: colorHex(c.Color_Fondo, '#F8FAFC'),
      wa: normalizarWhatsapp(c.WhatsApp),
      redes
    });
  }
  const slugs = new Set(tiendas.map((t) => t.slug));
  const categorias = [];
  for (const c of data.categorias) {
    const slug = normalizarSlug(c.Slug_Tienda);
    if (!slugs.has(slug) || !c.ID_Cat) continue;
    categorias.push({ id: String(c.ID_Cat), slug, nombre: String(c.Nombre_Tipo || 'Categoría'), imagen: await traerFoto(slug, c.Imagen_Cat_URL || ''), orden: Math.round(numero(c.Orden)) || 1 });
  }
  const productos = [];
  for (const [i, p] of data.productos.entries()) {
    const slug = normalizarSlug(p.Slug_Tienda);
    if (!slugs.has(slug) || !p.ID_Prod) continue;
    const imgs = [];
    for (const u of json(p.Imagenes_JSON, []) || []) imgs.push(await traerFoto(slug, u));
    productos.push({
      id: String(p.ID_Prod), slug, posicion: i + 1, fecha: iso(p.Fecha), nombre: String(p.Nombre || 'Producto'), idCat: String(p.ID_Cat || ''),
      precio: numero(p.Precio), anterior: numero(p.Precio_Anterior), desc: String(p.Descripcion || ''), imgs,
      destacado: p.Destacado === 'SI' || p.Destacado === true, estado: p.Estado === 'AGOTADO' ? 'AGOTADO' : 'ACTIVO'
    });
  }

  // 2) Escribir todo en una transacción
  await client.query('BEGIN');
  try {
    for (const t of tiendas) {
      await client.query(`INSERT INTO tiendas (slug, nombre, slogan, logo_url, banner_url, color_primario, color_acento, color_fondo, whatsapp, redes)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (slug) DO UPDATE SET nombre=$2, slogan=$3, logo_url=$4, banner_url=$5, color_primario=$6, color_acento=$7, color_fondo=$8, whatsapp=$9, redes=$10, actualizado_en=now()`,
      [t.slug, t.nombre, t.slogan, t.logo, t.banner, t.cp, t.ca, t.cf, t.wa, JSON.stringify(t.redes)]);
    }
    for (const u of data.usuarios) {
      const rol = u.Rol === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'TIENDA';
      const slug = rol === 'SUPER_ADMIN' ? 'MASTER' : normalizarSlug(u.Slug_Tienda);
      if (rol === 'TIENDA' && !slugs.has(slug)) continue;
      // Si el usuario ya entró en el servidor nuevo (clave en argon2), se respeta esa clave
      await client.query(`INSERT INTO usuarios (id, slug, rol, usuario, password_hash, password_algo, legacy_salt, estado, creado_en)
        VALUES ($1,$2,$3,$4,$5,'sha256-salt',$6,$7,$8)
        ON CONFLICT (id) DO UPDATE SET slug=$2, rol=$3, usuario=$4, estado=$7,
          password_hash = CASE WHEN usuarios.password_algo = 'argon2' THEN usuarios.password_hash ELSE $5 END,
          legacy_salt   = CASE WHEN usuarios.password_algo = 'argon2' THEN NULL ELSE $6 END`,
      [String(u.ID_Usuario), slug, rol, String(u.Usuario).trim().toLowerCase(), String(u.Password_Hash), String(u.Salt), u.Estado === 'ACTIVO' ? 'ACTIVO' : 'SUSPENDIDO', iso(u.Fecha_Creacion)]);
    }
    // Productos y categorías: iguales a Sheets en cada tienda importada
    const lista = [...slugs];
    await client.query('DELETE FROM categorias WHERE slug = ANY($1) AND NOT (id = ANY($2))', [lista, categorias.map((c) => c.id)]);
    await client.query('DELETE FROM productos WHERE slug = ANY($1) AND NOT (id = ANY($2))', [lista, productos.map((p) => p.id)]);
    for (const c of categorias) {
      await client.query(`INSERT INTO categorias (id, slug, nombre, imagen, orden) VALUES ($1,$2,$3,$4,$5)
        ON CONFLICT (id) DO UPDATE SET slug=$2, nombre=$3, imagen=$4, orden=$5`, [c.id, c.slug, c.nombre, c.imagen, c.orden]);
    }
    for (const p of productos) {
      await client.query(`INSERT INTO productos (id, slug, posicion, fecha, nombre, id_cat, precio, precio_anterior, descripcion, imagenes, destacado, estado)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT (id) DO UPDATE SET slug=$2, posicion=$3, fecha=$4, nombre=$5, id_cat=$6, precio=$7, precio_anterior=$8, descripcion=$9, imagenes=$10, destacado=$11, estado=$12`,
      [p.id, p.slug, p.posicion, p.fecha, p.nombre, p.idCat, p.precio, p.anterior, p.desc, JSON.stringify(p.imgs), p.destacado, p.estado]);
    }
    await client.query("SELECT setval(pg_get_serial_sequence('productos', 'posicion'), GREATEST((SELECT COALESCE(max(posicion), 0) FROM productos), 1))");
    if (ESPEJO) {
      const r = await client.query("DELETE FROM tiendas WHERE NOT (slug = ANY($1)) RETURNING slug", [lista]);
      await client.query("DELETE FROM usuarios WHERE rol = 'TIENDA' AND NOT (slug = ANY($1))", [lista]);
      if (r.rowCount) log('Tiendas borradas (ya no están en Sheets):', r.rows.map((x) => x.slug).join(', '));
    }
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    await client.end();
  }

  log(`\nListo: ${tiendas.length} tiendas, ${data.usuarios.length} usuarios, ${categorias.length} categorías, ${productos.length} productos, ${memo.size} fotos.`);
  if (fallidas.length) {
    log(`\nATENCIÓN: ${fallidas.length} foto(s) no se pudieron descargar (se dejó el enlace de Drive):`);
    fallidas.forEach((f) => log(`  ${f.slug}: ${f.url}`));
  }
}

main().catch((e) => { console.error('\nERROR:', e.message); process.exit(1); });
