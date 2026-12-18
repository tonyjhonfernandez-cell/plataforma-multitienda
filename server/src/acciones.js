// Acciones de la API: las mismas que tenía Apps Script (apps-script/Code.gs), ahora sobre PostgreSQL.
import fs from 'node:fs/promises';
import path from 'node:path';
import { q, tx } from './db.js';
import { CONFIG } from './config.js';
import { cacheGet, cacheSet, cacheClear } from './cache.js';
import { guardarBase64, guardarVideo, videoParte, videoTamano, videoTerminar, ErrorPublico } from './images.js';
import { usoTienda, olvidarUso, cabeFoto, cabeProducto, mensajeLimite } from './espacio.js';
import { hashPassword, verificarPassword, verificarFalso, crearSesion, cerrarSesionesDe, bloqueado, registrarFallo, limpiarFallos } from './auth.js';
import { normalizarSlug, normalizarWhatsapp, texto, numero, colorHex, nuevoId, SLUGS_RESERVADOS } from './util.js';

/** Plantillas que solo puede usar una tienda premium. */
export const PLANTILLAS_PREMIUM = ['giro', 'desfile', 'relato'];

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
    premium: !!t.premium,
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
  if (p.video) o.video = p.video; // video corto del producto (lo usan las plantillas que lo muestran)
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
    JOIN usuarios u ON u.slug = t.slug AND u.rol = 'TIENDA' AND u.estado = 'ACTIVO' WHERE t.en_vitrina`);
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
  if (!user) await verificarFalso(password);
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
  const { rows } = await q(`SELECT u.id, u.slug, u.rol, u.usuario, u.estado, u.creado_en, t.nombre, t.whatsapp, t.en_vitrina, t.premium,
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
      totalProductos: r.rol === 'SUPER_ADMIN' ? 0 : r.total,
      enVitrina: r.en_vitrina !== false,
      premium: !!r.premium
    }))
  });
}

/** Espacio y límites de cada tienda (para el super administrador). */
export async function saUsoTiendas() {
  const slugs = (await q('SELECT slug FROM tiendas ORDER BY slug')).rows.map((r) => r.slug);
  const uso = {};
  for (const s of slugs) uso[s] = await usoTienda(s);
  return ok({ uso });
}

/** Mostrar u ocultar una tienda en la portada de Cataloko (sigue funcionando por su enlace). */
export async function saCambiarVitrina(d) {
  const slug = normalizarSlug(d.slug);
  const r = await q('UPDATE tiendas SET en_vitrina = $2 WHERE slug = $1', [slug, !!d.visible]);
  if (!r.rowCount) return err('Tienda no encontrada.');
  cacheClear(slug);
  return ok({ message: d.visible ? 'La tienda se muestra en la portada.' : 'La tienda ya no aparece en la portada.' });
}

/** Plantillas premium: el super administrador las habilita o quita para una tienda. */
export async function saCambiarPremium(d) {
  const slug = normalizarSlug(d.slug);
  const r = await q('UPDATE tiendas SET premium = $2 WHERE slug = $1', [slug, !!d.premium]);
  if (!r.rowCount) return err('Tienda no encontrada.');
  cacheClear(slug);
  return ok({ message: d.premium ? 'La tienda ya puede usar las plantillas premium.' : 'La tienda ya no tiene plantillas premium.' });
}

export async function saCambiarLimites(d) {
  const slug = normalizarSlug(d.slug);
  const mb = Math.round(Number(d.limiteMb));
  const prods = Math.round(Number(d.limiteProductos));
  if (!Number.isFinite(mb) || mb < 1 || mb > 100000) return err('El espacio debe ser un número de MB entre 1 y 100000.');
  if (!Number.isFinite(prods) || prods < 1 || prods > 100000) return err('Los productos deben ser un número entre 1 y 100000.');
  const r = await q('UPDATE tiendas SET limite_mb = $2, limite_productos = $3 WHERE slug = $1', [slug, mb, prods]);
  if (!r.rowCount) return err('Tienda no encontrada.');
  olvidarUso(slug);
  return ok({ message: 'Límites guardados.', uso: await usoTienda(slug, { fresco: true }) });
}

/* ---------- Registro por cuenta propia (asistente Koko de la portada) ---------- */
const USUARIO_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
const registrosPorIp = new Map(); // ip -> [marcas de tiempo] (máx. 3 tiendas por día y por conexión)
const DIA = 24 * 60 * 60 * 1000;
setInterval(() => { const t = Date.now(); for (const [k, v] of registrosPorIp) if (!v.some((x) => t - x < DIA)) registrosPorIp.delete(k); }, 60 * 60 * 1000).unref();

async function slugLibre(slug) {
  if (!slug || slug.length < 3 || SLUGS_RESERVADOS.includes(slug)) return false;
  return !(await q('SELECT 1 FROM usuarios WHERE slug = $1 UNION SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount;
}
async function usuarioLibre(usuario) {
  if (!USUARIO_RE.test(usuario)) return false;
  return !(await q('SELECT 1 FROM usuarios WHERE usuario = $1', [usuario])).rowCount;
}
async function sugerir(base, libre) {
  for (let i = 2; i < 60; i++) { const c = `${base.slice(0, 36)}-${i}`; if (await libre(c)) return c; }
  return '';
}

/** ¿Está libre este enlace / este usuario? Si no, propone uno parecido. */
export async function registroDisponible(d) {
  const res = { ok: true };
  if (d.slug !== undefined) {
    const slug = normalizarSlug(d.slug).slice(0, 40);
    res.slug = slug;
    res.slugLibre = await slugLibre(slug);
    if (!res.slugLibre && slug.length >= 3) res.slugSugerido = await sugerir(slug, slugLibre);
  }
  if (d.usuario !== undefined) {
    const usuario = texto(d.usuario, 30).trim().toLowerCase();
    res.usuario = usuario;
    res.usuarioValido = USUARIO_RE.test(usuario);
    res.usuarioLibre = await usuarioLibre(usuario);
    if (res.usuarioValido && !res.usuarioLibre) res.usuarioSugerido = await sugerir(usuario.replace(/[.-]/g, ''), usuarioLibre);
  }
  return res;
}

/** Crea la tienda y su usuario, y deja la sesión abierta. No cambia contraseñas de cuentas existentes. */
export async function registrarTienda(d, ip) {
  if (process.env.REGISTRO_ABIERTO === '0') return err('El registro está cerrado por ahora. Escríbenos por WhatsApp.');
  if (texto(d.sitioWeb, 200).trim()) return err('No se pudo crear la tienda.'); // campo trampa: solo lo llenan robots
  const hechos = (registrosPorIp.get(ip) || []).filter((x) => Date.now() - x < DIA);
  if (hechos.length >= 3) return err('Ya se crearon varias tiendas desde esta conexión hoy. Inténtalo mañana o escríbenos por WhatsApp.');

  const nombre = texto(d.nombreTienda, 80).trim();
  const slug = normalizarSlug(d.slug).slice(0, 40);
  const digitos = String(d.whatsapp || '').replace(/\D/g, '').replace(/^51(?=9\d{8}$)/, '');
  const usuario = texto(d.usuario, 30).trim().toLowerCase();
  const password = texto(d.password, 200);

  if (nombre.length < 2) return err('Escribe el nombre de tu tienda.');
  if (slug.length < 3) return err('El enlace debe tener al menos 3 letras.');
  if (!/^9\d{8}$/.test(digitos)) return err('El WhatsApp debe ser un celular de 9 dígitos que empiece con 9.');
  if (!USUARIO_RE.test(usuario)) return err('El usuario debe tener de 3 a 30 letras o números (sin espacios).');
  if (password.length < 8) return err('La contraseña debe tener al menos 8 caracteres.');
  if (password.toLowerCase() === usuario) return err('La contraseña no puede ser igual al usuario.');
  if (!(await slugLibre(slug))) return err('Ese enlace ya está en uso. Elige otro.');
  if (!(await usuarioLibre(usuario))) return err('Ese usuario ya está en uso. Elige otro.');

  const id = nuevoId('USR');
  const hash = await hashPassword(password);
  try {
    await tx(async (c) => {
      await c.query('INSERT INTO tiendas (slug, nombre, slogan, whatsapp) VALUES ($1, $2, $3, $4)', [slug, nombre, 'Catálogo online', normalizarWhatsapp(digitos)]);
      await c.query("INSERT INTO usuarios (id, slug, rol, usuario, password_hash) VALUES ($1, $2, 'TIENDA', $3, $4)", [id, slug, usuario, hash]);
      await c.query("INSERT INTO categorias (id, slug, nombre, orden) VALUES ($1, $2, 'Destacados', 1)", [nuevoId('CAT'), slug]);
    });
  } catch (e) {
    if (e.code === '23505') return err('Ese enlace o usuario se acaba de ocupar. Elige otro.');
    throw e;
  }
  hechos.push(Date.now());
  registrosPorIp.set(ip, hechos);
  cacheClear(slug);
  const token = await crearSesion(id);
  return ok({ message: '¡Tu tienda está lista!', slug, token, user: { id, usuario, rol: 'TIENDA', slug } });
}

export async function saCrearTienda(d) {
  const slug = normalizarSlug(d.slug);
  const usuario = texto(d.usuario, 80).trim().toLowerCase();
  const password = texto(d.password, 200).trim();
  const nombreTienda = texto(d.nombreTienda, 120).trim();
  const whatsapp = normalizarWhatsapp(d.whatsapp);
  if (!slug || !usuario || !password || !nombreTienda) return err('Completa URL (slug), usuario, contraseña y nombre de la tienda.');
  if (SLUGS_RESERVADOS.includes(slug)) return err('Esa URL está reservada por el sistema.');
  if (password.length < 8) return err('La contraseña debe tener al menos 8 caracteres.');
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
  if (!d.idUsuario || nueva.length < 8) return err('La contraseña debe tener al menos 8 caracteres.');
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

/** Cambia la URL (slug) de una tienda: datos, carpeta de fotos y direcciones de las fotos. La URL vieja redirige a la nueva. */
export async function saCambiarUrl(d) {
  const slug = normalizarSlug(d.slug);
  const nuevo = normalizarSlug(d.nuevoSlug).slice(0, 40);
  if (!slug || slug === 'master') return err('Tienda no válida.');
  if (!nuevo || nuevo.length < 3) return err('La nueva URL debe tener al menos 3 letras o números.');
  if (nuevo === slug) return err('La nueva URL es igual a la actual.');
  if (SLUGS_RESERVADOS.includes(nuevo)) return err('Esa URL está reservada por el sistema.');
  if (!(await q('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Tienda no encontrada.');
  if ((await q('SELECT 1 FROM usuarios WHERE slug = $1 UNION SELECT 1 FROM tiendas WHERE slug = $1', [nuevo])).rowCount) return err('Ya existe una tienda con esa URL: /' + nuevo);
  const viejo = `/uploads/${slug}/`;
  const ruta = `/uploads/${nuevo}/`;
  const desde = path.join(CONFIG.uploadsDir, slug);
  const hasta = path.join(CONFIG.uploadsDir, nuevo);
  if (await fs.stat(hasta).then(() => true, () => false)) return err('Ya hay fotos guardadas con esa URL. Elige otra.');
  // Primero se mueve la carpeta de fotos; si la base de datos falla, se devuelve a su lugar
  const habiaFotos = await fs.rename(desde, hasta).then(() => true, (e) => { if (e.code === 'ENOENT') return false; throw e; });
  try {
    await tx(async (c) => {
      await c.query('UPDATE tiendas SET slug = $2 WHERE slug = $1', [slug, nuevo]); // categorías y productos lo siguen solos
      await c.query('UPDATE usuarios SET slug = $2 WHERE slug = $1', [slug, nuevo]);
      await c.query(`UPDATE tiendas SET logo_url = replace(logo_url, $1, $2), banner_url = replace(banner_url, $1, $2),
          redes = replace(redes::text, $1, $2)::jsonb WHERE slug = $3`, [viejo, ruta, nuevo]);
      await c.query('UPDATE categorias SET imagen = replace(imagen, $1, $2) WHERE slug = $3', [viejo, ruta, nuevo]);
      await c.query('UPDATE productos SET imagenes = replace(imagenes::text, $1, $2)::jsonb WHERE slug = $3', [viejo, ruta, nuevo]);
      await c.query('UPDATE visitas SET slug = $2 WHERE slug = $1', [slug, nuevo]);
      // Enlaces viejos: el anterior (y los que ya apuntaban a él) llevan a la nueva URL
      await c.query('DELETE FROM urls_antiguas WHERE slug = $1', [nuevo]);
      await c.query('UPDATE urls_antiguas SET nuevo = $2 WHERE nuevo = $1', [slug, nuevo]);
      await c.query('INSERT INTO urls_antiguas (slug, nuevo) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET nuevo = $2, creado_en = now()', [slug, nuevo]);
    });
  } catch (e) {
    if (habiaFotos) await fs.rename(hasta, desde).catch(() => {});
    if (e.code === '23505') return err('Esa URL se acaba de ocupar. Elige otra.');
    throw e;
  }
  olvidarUso(slug);
  cacheClear(slug);
  cacheClear(nuevo);
  return ok({ message: `Listo. La tienda ahora está en /${nuevo} (el enlace anterior lleva a la nueva dirección).`, slug: nuevo });
}

/** Si la URL es de una tienda que cambió de dirección, devuelve la nueva. */
export async function urlNueva(slug) {
  const r = (await q('SELECT nuevo FROM urls_antiguas WHERE slug = $1', [normalizarSlug(slug)])).rows[0];
  return r ? r.nuevo : null;
}

export async function saEliminarTienda(d) {
  const slug = normalizarSlug(d.slug);
  if (!slug || slug === 'master') return err('No se puede eliminar esta cuenta.');
  await tx(async (c) => {
    await c.query("DELETE FROM usuarios WHERE slug = $1 AND rol = 'TIENDA'", [slug]);
    await c.query('DELETE FROM tiendas WHERE slug = $1', [slug]); // borra también categorías y productos
    await c.query('DELETE FROM urls_antiguas WHERE slug = $1 OR nuevo = $1', [slug]);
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
  return ok({ config: mapearConfig(t), categorias: cats.map(mapearCategoria), productos: prods.map((p) => mapearProducto(p, true)), uso: await usoTienda(slug, { fresco: true }) });
}

export async function adminSubirImagen(slug, d) {
  if (!d.base64) return err('Imagen vacía.');
  if (!(await q('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Tienda no encontrada.');
  const prefix = texto(d.prefix, 20) || 'img';
  // Límite de espacio: la foto ya convertida pesa mucho menos que la original; se estima con margen y se revisa al final
  const estimado = Math.round(String(d.base64).length * 0.75 * 0.35);
  const previo = await cabeFoto(slug, estimado);
  if (!previo.ok) return limite(previo.pendientes ? 'pendientes' : 'espacio', previo.uso);
  try {
    const url = await guardarBase64(slug, d.base64, { prefijo: prefix, nitida: prefix === 'qr' });
    olvidarUso(slug);
    return ok({ url, fileId: path.basename(url, '.webp'), uso: await usoTienda(slug, { fresco: true }) });
  } catch (e) {
    if (e instanceof ErrorPublico) return err(e.message);
    throw e;
  }
}

/** Video propio para la primera pantalla (plantilla Desfile). Cuenta en el espacio de la tienda. */
export async function adminSubirVideo(slug, d) {
  if (!d.base64) return err('Video vacío.');
  if (!(await q('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Tienda no encontrada.');
  const previo = await cabeFoto(slug, Math.round(String(d.base64).length * 0.75));
  if (!previo.ok) return limite(previo.pendientes ? 'pendientes' : 'espacio', previo.uso);
  try {
    const url = await guardarVideo(slug, d.base64);
    olvidarUso(slug);
    return ok({ url, uso: await usoTienda(slug, { fresco: true }) });
  } catch (e) {
    if (e instanceof ErrorPublico) return err(e.message);
    throw e;
  }
}

/**
 * Video de portada por partes (hasta CONFIG.maxVideoMb). El panel manda partes en orden:
 * { id?, offset, base64, total } y al final { id, fin: true }. Cuenta en el espacio de la tienda.
 */
export async function adminSubirVideoParte(slug, d) {
  if (!(await q('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount) return err('Tienda no encontrada.');
  try {
    if (d.fin) {
      const tam = await videoTamano(slug, d.id);
      if (tam == null) return err('La subida del video se perdió. Inténtalo otra vez.');
      const previo = await cabeFoto(slug, tam);
      if (!previo.ok) return limite(previo.pendientes ? 'pendientes' : 'espacio', previo.uso);
      const url = await videoTerminar(slug, d.id);
      olvidarUso(slug);
      return ok({ url, uso: await usoTienda(slug, { fresco: true }) });
    }
    if (!d.id) {
      const total = Number(d.total) || 0;
      if (total > CONFIG.maxVideoMb * 1024 * 1024) return err(`El video pesa más de ${CONFIG.maxVideoMb} MB.`);
      const previo = await cabeFoto(slug, total);
      if (!previo.ok) return limite(previo.pendientes ? 'pendientes' : 'espacio', previo.uso);
    }
    const r = await videoParte(slug, { id: d.id, offset: d.offset, base64: d.base64 });
    return ok(r);
  } catch (e) {
    if (e instanceof ErrorPublico) return err(e.message);
    throw e;
  }
}

const urlImagen = (v) => texto(v, 500).trim();

/** Respuesta cuando la tienda llegó a su límite: el panel muestra el botón para escribir por WhatsApp. */
function limite(tipo, uso) {
  const msg = tipo === 'pendientes'
    ? 'Tienes muchas fotos subidas sin guardar. Guarda tus cambios o espera un día a que se liberen; si necesitas más espacio, escríbenos por WhatsApp.'
    : mensajeLimite(tipo, uso || { limiteMb: 0, limiteProductos: 0 });
  return { ok: false, error: msg, limite: tipo, uso };
}

export async function adminGuardarConfig(slug, d) {
  const t = (await q('SELECT * FROM tiendas WHERE slug = $1', [slug])).rows[0];
  if (!t) return err('Configuración no encontrada.');
  const redes = d.redes && typeof d.redes === 'object' && !Array.isArray(d.redes) ? d.redes : {};
  if (JSON.stringify(redes).length > 50000) return err('Demasiados datos en la configuración.');
  // Plantillas premium: solo si el super administrador la habilitó para esta tienda
  if (PLANTILLAS_PREMIUM.includes(redes.plantilla) && !t.premium) {
    const antes = t.redes && t.redes.plantilla;
    redes.plantilla = antes && !PLANTILLAS_PREMIUM.includes(antes) ? antes : 'principal';
  }
  // Fotos extra de portada (plantilla Principal): solo direcciones de imagen válidas, máximo 5
  if (redes.portadas !== undefined) {
    redes.portadas = (Array.isArray(redes.portadas) ? redes.portadas : [])
      .map((u) => urlImagen(u)).filter((u) => /^\/uploads\/[a-z0-9-]+\/[\w.-]+$/i.test(u) || /^https:\/\/[^\s"'<>]+$/i.test(u)).slice(0, 5);
  }
  // Imagen sin fondo de la portada (Arco, Órbita, Grano, Desfile): una por plantilla, solo direcciones válidas
  const figuraValida = (v) => { const u = urlImagen(v); return /^\/uploads\/[a-z0-9-]+\/[\w.-]+$/i.test(u) || /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; };
  if (redes.figura !== undefined) redes.figura = figuraValida(redes.figura);
  if (redes.figuras !== undefined) {
    const f = redes.figuras && typeof redes.figuras === 'object' && !Array.isArray(redes.figuras) ? redes.figuras : {};
    redes.figuras = {};
    for (const id of ['arco', 'orbita', 'grano', 'desfile']) { const u = figuraValida(f[id]); if (u) redes.figuras[id] = u; }
  }
  // Colores propios de cada plantilla: solo plantillas conocidas y colores #rrggbb
  if (redes.tplColores !== undefined) {
    const t = redes.tplColores && typeof redes.tplColores === 'object' && !Array.isArray(redes.tplColores) ? redes.tplColores : {};
    redes.tplColores = {};
    for (const id of ['atelier', 'arco', 'orbita', 'grano', 'foco', 'giro']) {
      const c = t[id] && typeof t[id] === 'object' ? t[id] : {};
      const ok = {};
      for (const [k, v] of Object.entries(c).slice(0, 8)) if (/^[a-z]{1,20}$/.test(k) && /^#[0-9a-f]{6}$/i.test(String(v))) ok[k] = String(v).toLowerCase();
      if (Object.keys(ok).length) redes.tplColores[id] = ok;
    }
  }
  if (redes.creditos !== undefined) redes.creditos = texto(redes.creditos, 600).replace(/[<>]/g, '').trim();
  if (redes.portada !== undefined) {
    const p = redes.portada && typeof redes.portada === 'object' ? redes.portada : {};
    redes.portada = { titulo: texto(p.titulo, 60).trim(), texto: texto(p.texto, 140).trim(), boton: texto(p.boton, 24).trim() };
    // Qué va en la primera pantalla de la plantilla Desfile (video de la plantilla, imagen sin fondo, foto o producto)
    if (['video', 'figura', 'foto', 'producto'].includes(p.desfile)) redes.portada.desfile = p.desfile;
    // Video propio de la tienda (solo uno subido por ella misma)
    const v = texto(p.video, 200).trim();
    if (new RegExp(`^/uploads/${slug}/video_[\\w.-]+\\.(mp4|webm)$`).test(v)) redes.portada.video = v;
    // Encuadre del video en celular: lados (x) y arriba/abajo (y) en %, tamaño (z) de 50 a 200 %
    const vp = p.videoPos && typeof p.videoPos === 'object' ? p.videoPos : null;
    if (vp) {
      const n = (x, min, max, def) => { const k = Number(x); return Number.isFinite(k) ? Math.min(max, Math.max(min, Math.round(k))) : def; };
      redes.portada.videoPos = { x: n(vp.x, 0, 100, 80), y: n(vp.y, 0, 100, 38), z: n(vp.z, 50, 200, 100) };
    }
  }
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
  const cabe = await cabeProducto(slug);
  if (!cabe.ok) return limite('productos', cabe.uso);
  const id = nuevoId('PROD');
  await q(`INSERT INTO productos (id, slug, nombre, id_cat, precio, precio_anterior, descripcion, imagenes, destacado, estado)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'ACTIVO')`, [id, slug, nombre, ...vals]);
  cacheClear(slug);
  olvidarUso(slug);
  return ok({ id, uso: await usoTienda(slug, { fresco: true }) });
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
  olvidarUso(slug);
  return ok({ uso: await usoTienda(slug, { fresco: true }) });
}
