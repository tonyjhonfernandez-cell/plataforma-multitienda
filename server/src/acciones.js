// Acciones de la API: las mismas que tenía Apps Script (apps-script/Code.gs), ahora sobre PostgreSQL.
import fs from 'node:fs/promises';
import path from 'node:path';
import { q, tx } from './db.js';
import { CONFIG } from './config.js';
import { cacheGet, cacheSet, cacheClear } from './cache.js';
import { guardarBase64, ErrorPublico } from './images.js';
import { hashPassword, verificarPassword, crearSesion, cerrarSesionesDe, bloqueado, registrarFallo, limpiarFallos } from './auth.js';
import { normalizarSlug, normalizarWhatsapp, texto, numero, colorHex, nuevoId, SLUGS_RESERVADOS } from './util.js';

const ok = (obj = {}) => ({ ok: true, ...obj });
const err = (error, extra = {}) => ({ ok: false, error, ...extra });

export function mapearConfig(t) {
  return {
    slug: t.slug,
    nombre: t.nombre,
    slogan: t.slogan || '',
    logoUrl: t.logo_url || '',
    bannerUrl: t.banner_url || '',
    colorPrimario: t.color_primario || '#0F4C81',
    colorAcento: t.color_acento || '#E11D48',
    colorFondo: t.color_fondo || '#F8FAFC',
    whatsapp: normalizarWhatsapp(t.whatsapp),
    redes: t.redes || {}
  };
}

const mapearCategoria = (c) => ({ id: c.id, nombre: c.nombre, imagen: c.imagen || '', orden: Number(c.orden || 0) });
const mapearProducto = (p, conEstado = false) => {
  const o = {
    id: p.id,
    nombre: p.nombre,
    idCat: p.id_cat,
    precio: Number(p.precio || 0),
    precioAnterior: Number(p.precio_anterior || 0),
    descripcion: p.descripcion || '',
    imagenes: Array.isArray(p.imagenes) ? p.imagenes : [],
    destacado: !!p.destacado
  };
  if (conEstado) { o.fecha = p.fecha instanceof Date ? p.fecha.toISOString() : p.fecha; o.estado = p.estado; }
  return o;
};

/* ---------- Lectura pública ---------- */
export async function obtenerTiendaPublica(slug) {
  const key = `tienda:${slug}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const dueño = (await q("SELECT estado FROM usuarios WHERE slug = $1 AND rol = 'TIENDA' LIMIT 1", [slug])).rows[0];
  let res;
  if (!dueño) res = err('La tienda solicitada no existe.', { notFound: true });
  else if (dueño.estado !== 'ACTIVO') res = err('Esta tienda no se encuentra disponible temporalmente.', { suspended: true });
  else {
    const t = (await q('SELECT * FROM tiendas WHERE slug = $1', [slug])).rows[0];
    if (!t) res = err('Configuración de tienda no encontrada.', { notFound: true });
    else {
      const cats = (await q('SELECT * FROM categorias WHERE slug = $1 ORDER BY orden, creado_en', [slug])).rows;
      const prods = (await q("SELECT * FROM productos WHERE slug = $1 AND estado = 'ACTIVO' ORDER BY posicion", [slug])).rows;
      res = ok({ config: mapearConfig(t), categorias: cats.map(mapearCategoria), productos: prods.map((p) => mapearProducto(p)) });
    }
  }
  cacheSet(key, res);
  return res;
}

/** Vitrina de la portada: tiendas activas con hasta 4 fotos (sin datos privados). */
export async function obtenerVitrina() {
  const cached = cacheGet('vitrina');
  if (cached) return cached;
  const { rows } = await q(`SELECT t.* FROM tiendas t
    JOIN usuarios u ON u.slug = t.slug AND u.rol = 'TIENDA' AND u.estado = 'ACTIVO'`);
  const prods = (await q("SELECT slug, nombre, precio, imagenes, destacado FROM productos WHERE estado = 'ACTIVO' ORDER BY posicion")).rows;
  const tiendas = rows.map((t) => {
    const propios = prods.filter((p) => p.slug === t.slug);
    const muestra = propios
      .map((p) => ({ nombre: p.nombre, precio: Number(p.precio || 0), imagen: (p.imagenes || [])[0] || '', destacado: !!p.destacado }))
      .filter((p) => p.imagen)
      .sort((a, b) => Number(b.destacado) - Number(a.destacado))
      .slice(0, 4);
    return { config: mapearConfig(t), totalProductos: propios.length, productos: muestra };
  }).sort((a, b) => b.totalProductos - a.totalProductos);
  const res = ok({ tiendas });
  cacheSet('vitrina', res);
  return res;
}

/* ---------- Sesión ---------- */
export async function login({ usuario, password }, ip) {
  if (!usuario || !password) return err('Ingresa usuario y contraseña.');
  const u = String(usuario).trim().toLowerCase().slice(0, 80);
  if (bloqueado(ip, u)) return err('Demasiados intentos. Espera 15 minutos e inténtalo de nuevo.');
  const user = (await q('SELECT * FROM usuarios WHERE usuario = $1', [u])).rows[0];
  if (!user || !(await verificarPassword(user, String(password)))) {
    registrarFallo(ip, u);
    return err('Usuario o contraseña incorrectos.');
  }
  if (user.estado !== 'ACTIVO') return err('Esta cuenta se encuentra suspendida. Contacta al administrador.');
  limpiarFallos(u);
  const token = await crearSesion(user.id);
  return ok({ token, user: { id: user.id, usuario: user.usuario, rol: user.rol, slug: user.slug } });
}

/* ---------- Super administrador ---------- */
export async function saListarTiendas() {
  const { rows } = await q(`SELECT u.id, u.slug, u.rol, u.usuario, u.estado, u.creado_en, t.nombre, t.whatsapp,
      (SELECT count(*)::int FROM productos p WHERE p.slug = u.slug) AS total
    FROM usuarios u LEFT JOIN tiendas t ON t.slug = u.slug ORDER BY u.creado_en`);
  return ok({
    cuentas: rows.map((r) => ({
      idUsuario: r.id,
      slug: r.slug,
      rol: r.rol,
      usuario: r.usuario,
      estado: r.estado,
      fechaCreacion: r.creado_en instanceof Date ? r.creado_en.toISOString() : r.creado_en,
      nombreTienda: r.nombre || (r.rol === 'SUPER_ADMIN' ? 'Administrador General' : ''),
      whatsapp: r.whatsapp || '',
      totalProductos: r.rol === 'SUPER_ADMIN' ? 0 : r.total
    }))
  });
}

export async function saCrearTienda(d) {
  const slug = normalizarSlug(d.slug);
  const usuario = texto(d.usuario, 80).trim().toLowerCase();
  const password = texto(d.password, 200).trim();
  const nombreTienda = texto(d.nombreTienda, 120).trim();
  const whatsapp = normalizarWhatsapp(d.whatsapp);
  if (!slug || !usuario || !password || !nombreTienda) return err('Completa URL (slug), usuario, contraseña y nombre de la tienda.');
  if (SLUGS_RESERVADOS.includes(slug)) return err('Esa URL está reservada por el sistema.');
  if (password.length < 4) return err('La contraseña debe tener al menos 4 caracteres.');
  if ((await q('SELECT 1 FROM usuarios WHERE slug = $1 UNION SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Ya existe una tienda con esa URL: /' + slug);
  if ((await q('SELECT 1 FROM usuarios WHERE usuario = $1', [usuario])).rowCount) return err('Ese nombre de usuario ya está en uso.');
  const hash = await hashPassword(password);
  await tx(async (c) => {
    await c.query('INSERT INTO tiendas (slug, nombre, slogan, whatsapp) VALUES ($1, $2, $3, $4)', [slug, nombreTienda, 'Calidad y estilo en cada detalle', whatsapp]);
    await c.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ($1, $2, 'TIENDA', $3, $4)", [nuevoId('USR'), slug, usuario, hash]);
    await c.query("INSERT INTO categorias (id, slug, nombre, orden) VALUES ($1, $2, 'Destacados', 1)", [nuevoId('CAT'), slug]);
  });
  cacheClear(slug);
  return ok({ message: 'Tienda creada exitosamente.', slug });
}

export async function saCambiarPassword(d) {
  const nueva = texto(d.nuevaPassword, 200).trim();
  if (!d.idUsuario || nueva.length < 4) return err('La contraseña debe tener al menos 4 caracteres.');
  const r = await q("UPDATE usuarios SET password_hash = $1, password_algo = 'argon2', legacy_salt = NULL WHERE id = $2", [await hashPassword(nueva), String(d.idUsuario)]);
  if (!r.rowCount) return err('Usuario no encontrado.');
  await cerrarSesionesDe(String(d.idUsuario)); // la clave antigua deja de servir en otros dispositivos
  return ok({ message: 'Contraseña actualizada de forma segura.' });
}

export async function saCambiarEstado(d) {
  const estado = d.estado === 'ACTIVO' ? 'ACTIVO' : 'SUSPENDIDO';
  const u = (await q('SELECT id, rol, slug FROM usuarios WHERE id = $1', [String(d.idUsuario || '')])).rows[0];
  if (!u) return err('Usuario no encontrado.');
  if (u.rol === 'SUPER_ADMIN') return err('No puedes suspender al Super Administrador.');
  await q('UPDATE usuarios SET estado = $1 WHERE id = $2', [estado, u.id]);
  if (estado === 'SUSPENDIDO') await cerrarSesionesDe(u.id);
  cacheClear(u.slug);
  return ok({ message: 'Estado actualizado a ' + estado });
}

export async function saEliminarTienda(d) {
  const slug = normalizarSlug(d.slug);
  if (!slug || slug === 'master') return err('No se puede eliminar esta cuenta.');
  await tx(async (c) => {
    await c.query("DELETE FROM usuarios WHERE slug = $1 AND rol = 'TIENDA'", [slug]);
    await c.query('DELETE FROM tiendas WHERE slug = $1', [slug]); // borra también categorías y productos
  });
  // Como la papelera de Drive: las fotos se mueven a uploads/_eliminadas (no se pierden de inmediato)
  const from = path.join(CONFIG.uploadsDir, slug);
  const to = path.join(CONFIG.uploadsDir, '_eliminadas', `${slug}-${Date.now()}`);
  await fs.mkdir(path.dirname(to), { recursive: true });
  await fs.rename(from, to).catch(() => {});
  cacheClear(slug);
  return ok({ message: 'Tienda y todos sus datos eliminados.' });
}

/* ---------- Panel de cada tienda ---------- */
export async function adminObtenerDatos(slug) {
  const t = (await q('SELECT * FROM tiendas WHERE slug = $1', [slug])).rows[0];
  if (!t) return err('Tienda no encontrada.');
  const cats = (await q('SELECT * FROM categorias WHERE slug = $1 ORDER BY orden, creado_en', [slug])).rows;
  const prods = (await q('SELECT * FROM productos WHERE slug = $1 ORDER BY posicion', [slug])).rows;
  return ok({ config: mapearConfig(t), categorias: cats.map(mapearCategoria), productos: prods.map((p) => mapearProducto(p, true)) });
}

export async function adminSubirImagen(slug, d) {
  if (!d.base64) return err('Imagen vacía.');
  if (!(await q('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Tienda no encontrada.');
  const prefix = texto(d.prefix, 20) || 'img';
  try {
    const url = await guardarBase64(slug, d.base64, { prefijo: prefix, nitida: prefix === 'qr' });
    return ok({ url, fileId: path.basename(url, '.webp') });
  } catch (e) {
    if (e instanceof ErrorPublico) return err(e.message);
    throw e;
  }
}

const urlImagen = (v) => texto(v, 500).trim();

export async function adminGuardarConfig(slug, d) {
  const t = (await q('SELECT * FROM tiendas WHERE slug = $1', [slug])).rows[0];
  if (!t) return err('Configuración no encontrada.');
  const redes = d.redes && typeof d.redes === 'object' && !Array.isArray(d.redes) ? d.redes : {};
  if (JSON.stringify(redes).length > 50000) return err('Demasiados datos en la configuración.');
  await q(`UPDATE tiendas SET nombre = $2, slogan = $3, logo_url = $4, banner_url = $5, color_primario = $6,
      color_acento = $7, color_fondo = $8, whatsapp = $9, redes = $10, actualizado_en = now() WHERE slug = $1`, [
    slug,
    texto(d.nombre, 120).trim() || t.nombre,
    texto(d.slogan, 300),
    d.logoUrl !== undefined ? urlImagen(d.logoUrl) : t.logo_url,
    d.bannerUrl !== undefined ? urlImagen(d.bannerUrl) : t.banner_url,
    colorHex(d.colorPrimario, '#0F4C81'),
    colorHex(d.colorAcento, '#E11D48'),
    colorHex(d.colorFondo, '#F8FAFC'),
    normalizarWhatsapp(d.whatsapp),
    JSON.stringify(redes)
  ]);
  cacheClear(slug);
  return ok({ message: 'Diseño y configuración guardados.' });
}

export async function adminGuardarCategoria(slug, d) {
  const nombre = texto(d.nombre, 80).trim();
  if (!nombre) return err('Escribe el nombre de la categoría.');
  if (d.idCat) {
    const r = await q('UPDATE categorias SET nombre = $3, imagen = $4, orden = $5 WHERE id = $1 AND slug = $2',
      [String(d.idCat), slug, nombre, urlImagen(d.imagen), Math.round(numero(d.orden)) || 1]);
    if (r.rowCount) { cacheClear(slug); return ok({ id: d.idCat }); }
  }
  const id = nuevoId('CAT');
  await q('INSERT INTO categorias (id, slug, nombre, imagen, orden) VALUES ($1, $2, $3, $4, $5)', [id, slug, nombre, urlImagen(d.imagen), Math.round(numero(d.orden)) || 99]);
  cacheClear(slug);
  return ok({ id });
}

export async function adminEliminarCategoria(slug, idCat) {
  const r = await q('DELETE FROM categorias WHERE id = $1 AND slug = $2', [String(idCat || ''), slug]);
  if (!r.rowCount) return err('Categoría no encontrada.');
  cacheClear(slug);
  return ok();
}

export async function adminGuardarProducto(slug, d) {
  const nombre = texto(d.nombre, 160).trim();
  if (!nombre) return err('El producto necesita un nombre.');
  const imagenes = (Array.isArray(d.imagenes) ? d.imagenes : []).map(urlImagen).filter(Boolean).slice(0, 12);
  const vals = [texto(d.idCat, 60), numero(d.precio), numero(d.precioAnterior), texto(d.descripcion, 4000), JSON.stringify(imagenes), !!d.destacado];
  if (d.idProd) {
    // Al editar se conservan la fecha de creación y el estado (salvo que se envíe uno)
    const estado = d.estado ? (d.estado === 'AGOTADO' ? 'AGOTADO' : 'ACTIVO') : null;
    const r = await q(`UPDATE productos SET nombre = $3, id_cat = $4, precio = $5, precio_anterior = $6, descripcion = $7,
        imagenes = $8, destacado = $9, estado = COALESCE($10, estado) WHERE id = $1 AND slug = $2`,
    [String(d.idProd), slug, nombre, ...vals, estado]);
    if (r.rowCount) { cacheClear(slug); return ok({ id: d.idProd }); }
  }
  const id = nuevoId('PROD');
  await q(`INSERT INTO productos (id, slug, nombre, id_cat, precio, precio_anterior, descripcion, imagenes, destacado, estado)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ACTIVO')`, [id, slug, nombre, ...vals]);
  cacheClear(slug);
  return ok({ id });
}

export async function adminCambiarEstadoProducto(slug, idProd, estado) {
  const r = await q('UPDATE productos SET estado = $3 WHERE id = $1 AND slug = $2', [String(idProd || ''), slug, estado === 'AGOTADO' ? 'AGOTADO' : 'ACTIVO']);
  if (!r.rowCount) return err('Producto no encontrado.');
  cacheClear(slug);
  return ok();
}

export async function adminEliminarProducto(slug, idProd) {
  const r = await q('DELETE FROM productos WHERE id = $1 AND slug = $2', [String(idProd || ''), slug]);
  if (!r.rowCount) return err('Producto no encontrado.');
  cacheClear(slug);
  return ok();
}
