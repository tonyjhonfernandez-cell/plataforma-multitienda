// Cataloko · servidor HTTP (API + páginas). Detrás de Nginx, escucha solo en 127.0.0.1.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { CONFIG } from './config.js';
import { pool } from './db.js';
import { verificarSesion, cerrarSesion } from './auth.js';
import { buildMeta, injectMeta } from './share-meta.js';
import { robotsTxt, sitemapXml, jsonLd, catalogoHtml, homeJsonLd } from './seo.js';
import { normalizarSlug, SLUGS_RESERVADOS } from './util.js';
import * as A from './acciones.js';
import { contarVisita, estadisticasVisitas, estadoServidor, guardarVisitas, registrarPulso, conectadosAhora } from './visitas.js';

const JSON_TYPE = 'application/json; charset=utf-8';
const SEGURIDAD = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' };
// Páginas: el navegador solo carga código, estilos y datos de este mismo sitio (frena scripts inyectados),
// no se puede meter la web dentro de otra (clickjacking) y no pide cámara, micrófono ni ubicación.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",   // los botones usan onclick="..."; no se permite ningún script de afuera
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'"
].join('; ');
const SEGURIDAD_HTML = {
  'content-security-policy': CSP,
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'cross-origin-opener-policy': 'same-origin'
};

function send(res, status, body, headers = {}) {
  const html = String(headers['content-type'] || '').startsWith('text/html');
  const https = String(res.req && res.req.headers['x-forwarded-proto'] || '').startsWith('https');
  res.writeHead(status, {
    ...SEGURIDAD,
    ...(html ? SEGURIDAD_HTML : {}),
    ...(https ? { 'strict-transport-security': 'max-age=31536000; includeSubDomains' } : {}),
    ...headers
  });
  res.end(body);
}

/* Freno a abusos: máximo de peticiones a la API por IP y por minuto (una persona normal usa muy pocas). */
const LIMITE_MINUTO = { POST: 240, GET: 600 };
const contadores = new Map();
setInterval(() => contadores.clear(), 60 * 1000).unref();
function demasiadas(req) {
  const k = `${req.method}|${clientIp(req)}`;
  const n = (contadores.get(k) || 0) + 1;
  if (contadores.size < 50000 || contadores.has(k)) contadores.set(k, n);
  return n > (LIMITE_MINUTO[req.method] || 600);
}
const sendJson = (res, obj, status = 200, extra = {}) => send(res, status, JSON.stringify(obj), { 'content-type': JSON_TYPE, 'cache-control': 'no-store', ...extra });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    let excedido = false;
    req.on('data', (c) => {
      if (excedido) return; // se descarta el resto sin guardarlo
      size += c.length;
      if (size > limit) { excedido = true; chunks.length = 0; reject(Object.assign(new Error('La solicitud es demasiado grande.'), { status: 413 })); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const clientIp = (req) => String(req.headers['x-real-ip'] || req.socket.remoteAddress || '');

/* ---------- POST /api (mismas acciones que Apps Script) ---------- */
const ESCRITURA_SA = { sa_stats: async () => ({ ok: true, visitas: await estadisticasVisitas(), servidor: await estadoServidor(), enLinea: await conectadosAhora() }), sa_online: async () => ({ ok: true, enLinea: await conectadosAhora() }), sa_list_stores: A.saListarTiendas, sa_usage: A.saUsoTiendas, sa_set_limits: A.saCambiarLimites, sa_set_vitrina: A.saCambiarVitrina, sa_set_premium: A.saCambiarPremium, sa_change_slug: A.saCambiarUrl, sa_create_store: A.saCrearTienda, sa_update_password: A.saCambiarPassword, sa_toggle_status: A.saCambiarEstado, sa_delete_store: A.saEliminarTienda };

async function apiPost(req, res) {
  let payload;
  try { payload = JSON.parse((await readBody(req, CONFIG.maxUploadMb * 1.45 * 1024 * 1024)) || '{}'); } catch (e) {
    res.setHeader('connection', 'close');
    return sendJson(res, { ok: false, error: e.status === 413 ? `El archivo pesa más de ${CONFIG.maxUploadMb} MB.` : 'Solicitud inválida.' }, e.status || 400);
  }
  const action = String(payload.action || '');
  if (action === 'login') return sendJson(res, await A.login(payload, clientIp(req)));
  if (action === 'visita') { contarVisita(payload.slug, clientIp(req), String(req.headers['user-agent'] || '')); return sendJson(res, { ok: true }); }
  if (action === 'pulso') {
    const sesion = payload.slug === '_panel' && payload.token ? await verificarSesion(payload.token) : null;
    registrarPulso({ slug: payload.slug, pestana: payload.pestana, ip: clientIp(req), ua: String(req.headers['user-agent'] || ''), sesion });
    return sendJson(res, { ok: true });
  }
  if (action === 'registro_disponible') return sendJson(res, await A.registroDisponible(payload));
  if (action === 'registro_tienda') return sendJson(res, await A.registrarTienda(payload, clientIp(req)));
  if (action === 'logout') { if (payload.token) await cerrarSesion(payload.token); return sendJson(res, { ok: true }); }

  const session = await verificarSesion(payload.token);
  if (!session) return sendJson(res, { ok: false, authError: true, error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.' });

  if (action.startsWith('sa_')) {
    if (session.rol !== 'SUPER_ADMIN') return sendJson(res, { ok: false, error: 'Acceso denegado. Se requiere rol de Super Administrador.' });
    const fn = Object.hasOwn(ESCRITURA_SA, action) ? ESCRITURA_SA[action] : null;
    return sendJson(res, fn ? await fn(payload) : { ok: false, error: 'Acción POST desconocida: ' + action });
  }

  // Panel de tienda: cada tienda solo toca lo suyo; el super admin elige la tienda con payload.slug
  const slug = session.rol === 'SUPER_ADMIN' && payload.slug ? normalizarSlug(payload.slug) : session.slug;
  switch (action) {
    case 'admin_get_data': return sendJson(res, await A.adminObtenerDatos(slug));
    case 'admin_save_config': return sendJson(res, await A.adminGuardarConfig(slug, payload));
    case 'admin_upload_image': return sendJson(res, await A.adminSubirImagen(slug, payload));
    case 'admin_upload_video': return sendJson(res, await A.adminSubirVideo(slug, payload));
    case 'admin_upload_video_part': return sendJson(res, await A.adminSubirVideoParte(slug, payload));
    case 'admin_save_category': return sendJson(res, await A.adminGuardarCategoria(slug, payload));
    case 'admin_delete_category': return sendJson(res, await A.adminEliminarCategoria(slug, payload.idCat));
    case 'admin_save_product': return sendJson(res, await A.adminGuardarProducto(slug, payload));
    case 'admin_toggle_product': return sendJson(res, await A.adminCambiarEstadoProducto(slug, payload.idProd, payload.estado));
    case 'admin_delete_product': return sendJson(res, await A.adminEliminarProducto(slug, payload.idProd));
    default: return sendJson(res, { ok: false, error: 'Acción POST desconocida: ' + action });
  }
}

/* ---------- Lectura pública ---------- */
const PUBLIC_CACHE = { 'cache-control': 'public, max-age=0, must-revalidate' };

async function apiGet(req, res, url) {
  const p = url.pathname;
  const action = p === '/api/tienda' ? 'getStore' : p === '/api/vitrina' ? 'listStores' : (url.searchParams.get('action') || 'getStore');
  if (p === '/api/health' || action === 'ping') {
    await pool.query('SELECT 1');
    return sendJson(res, { ok: true, status: 'API Operativa', timestamp: new Date().toISOString() });
  }
  if (action === 'getStore') {
    const slug = normalizarSlug(url.searchParams.get('slug') || '');
    if (!slug) return sendJson(res, { ok: false, error: 'Tienda no especificada.' }, 400);
    const data = await A.obtenerTiendaPublica(slug);
    if (data.notFound) {
      const nuevo = await A.urlNueva(slug); // la tienda cambió de dirección
      if (nuevo) return sendJson(res, { ...data, movedTo: nuevo }, 200, PUBLIC_CACHE);
    }
    return sendJson(res, data, 200, PUBLIC_CACHE);
  }
  if (action === 'listStores') return sendJson(res, await A.obtenerVitrina(), 200, PUBLIC_CACHE);
  return sendJson(res, { ok: false, error: 'Acción GET no válida.' }, 400);
}

/* ---------- Páginas (index.html con vista previa para WhatsApp) ---------- */
let indexCache = { mtime: 0, html: '' };
function indexHtml() {
  const file = path.join(CONFIG.webDir, 'index.html');
  const st = fs.statSync(file);
  if (st.mtimeMs !== indexCache.mtime) indexCache = { mtime: st.mtimeMs, html: fs.readFileSync(file, 'utf8') };
  return indexCache.html;
}

// Dirección del sitio para los enlaces de la vista previa. Solo nombres de dominio bien formados y,
// si existe SITE_HOSTS (lista separada por comas), solo esos.
const HOSTS_OK = String(process.env.SITE_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
function originOf(req) {
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim() === 'https' ? 'https' : 'http';
  let host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  if (!/^[a-z0-9.-]{1,253}(:\d{1,5})?$/.test(host) || (HOSTS_OK.length && !HOSTS_OK.includes(host.replace(/:\d+$/, '')))) host = HOSTS_OK[0] || 'cataloko.net.pe';
  return `${proto}://${host}`;
}

const HTML = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' };
/** Página que no debe salir en Google (panel, tienda inexistente o suspendida). */
const noIndex = (html) => html.replace('</head>', '  <meta name="robots" content="noindex">\n</head>');
const NOINDEX = { ...HTML, 'x-robots-tag': 'noindex' };

async function page(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean);
  const slug = normalizarSlug(url.searchParams.get('tienda') || (parts.length === 1 ? parts[0] : ''));
  const html = indexHtml();
  const origin = originOf(req);
  const pageUrl = origin + url.pathname + url.search;
  // Panel y otras rutas del sistema: funcionan, pero fuera de Google
  if (parts.length === 1 && SLUGS_RESERVADOS.includes(normalizarSlug(parts[0])) && !url.searchParams.get('tienda')) return send(res, 200, noIndex(html), NOINDEX);
  // Rutas con varias partes no existen: 404 (la página igual carga y muestra su aviso)
  if (parts.length > 1) return send(res, 404, noIndex(html), NOINDEX);
  if (!slug || SLUGS_RESERVADOS.includes(slug)) {
    // Portada: datos de la marca para Google
    const home = injectMeta(html, buildMeta(null, pageUrl)).replace('</head>', `  ${homeJsonLd(origin)}\n</head>`);
    return send(res, 200, home, HTML);
  }

  const data = await A.obtenerTiendaPublica(slug).catch(() => null);
  if (!data) return send(res, 503, html, { ...HTML, 'retry-after': '120' }); // falla pasajera: que Google vuelva luego
  if (data.notFound) {
    // Tienda que cambió de URL: el enlace viejo lleva a la nueva (solo rutas /tienda, sin ?tienda=)
    if (parts.length === 1 && !url.searchParams.get('tienda')) {
      const nuevo = await A.urlNueva(slug).catch(() => null);
      if (nuevo) return send(res, 301, '', { location: `/${encodeURIComponent(nuevo)}${url.search}`, 'cache-control': 'no-cache' });
    }
    return send(res, 404, noIndex(injectMeta(html, buildMeta(null, pageUrl))), NOINDEX);
  }
  if (!data.ok) return send(res, 200, noIndex(injectMeta(html, buildMeta(null, pageUrl))), NOINDEX); // suspendida

  let out = injectMeta(html, buildMeta(data, pageUrl));
  // Para Google: datos estructurados y el catálogo ya escrito (la página lo reemplaza con su diseño)
  out = out.replace('</head>', `  ${jsonLd(data, origin, url.searchParams.get('producto'))}\n</head>`);
  const { hero, grid } = catalogoHtml(data);
  out = out.replace('<section id="heroContainer" class="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6 sm:pt-8"></section>', (m) => m.replace('></section>', `>${hero}</section>`))
    .replace('<div id="storeProductGrid" class="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"></div>', (m) => m.replace('></div>', `>${grid}</div>`));
  send(res, 200, out, HTML);
}

/* ---------- Fotos: JPG para la vista previa, generado la primera vez ---------- */
async function ogImage(res, url) {
  const m = url.pathname.match(/^\/uploads\/([a-z0-9-]+)\/([A-Za-z0-9_.-]+)-og\.jpg$/);
  if (!m) return false;
  const src = path.join(CONFIG.uploadsDir, m[1], `${m[2]}.webp`);
  const out = path.join(CONFIG.uploadsDir, m[1], `${m[2]}-og.jpg`);
  try {
    await fsp.access(out).catch(async () => {
      await sharp(src).resize({ width: 1200, withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
    });
    send(res, 200, await fsp.readFile(out), { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' });
  } catch (e) {
    send(res, 404, 'No encontrado', { 'content-type': 'text/plain; charset=utf-8' });
  }
  return true;
}

/* ---------- Archivos estáticos (solo en pruebas locales; en el servidor los entrega Nginx) ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm', '.txt': 'text/plain' };
async function staticFile(res, url) {
  const p = decodeURIComponent(url.pathname);
  let base;
  if (p.startsWith('/uploads/')) base = CONFIG.uploadsDir;
  else if (p.startsWith('/assets/') || p.startsWith('/docs/')) base = CONFIG.webDir;
  else return false;
  const rel = p.startsWith('/uploads/') ? p.slice('/uploads/'.length) : p.slice(1);
  const file = path.resolve(base, rel);
  if (!file.startsWith(path.resolve(base) + path.sep)) return false;
  try {
    const buf = await fsp.readFile(file);
    send(res, 200, buf, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    return true;
  } catch (e) { return false; }
}

/* ---------- Enrutador ---------- */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if ((url.pathname === '/api' || url.pathname.startsWith('/api/')) && demasiadas(req)) {
      return sendJson(res, { ok: false, error: 'Demasiadas solicitudes seguidas. Espera un minuto e inténtalo otra vez.' }, 429, { 'retry-after': '60' });
    }
    if (url.pathname === '/api' && req.method === 'POST') return await apiPost(req, res);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, { ok: false, error: 'Método no permitido.' }, 405);
      return await apiGet(req, res, url);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método no permitido');
    if (url.pathname.startsWith('/uploads/') && (await ogImage(res, url))) return;
    if (CONFIG.serveStatic && (await staticFile(res, url))) return;
    if (url.pathname.startsWith('/uploads/') || url.pathname.startsWith('/assets/')) return send(res, 404, 'No encontrado', { 'content-type': 'text/plain; charset=utf-8' });
    // Archivo de verificación de Google Search Console (googleXXXXXXXXXXXXXXXX.html en la raíz del proyecto)
    if (/^\/google[0-9a-f]{16}\.html$/.test(url.pathname)) {
      const f = path.join(CONFIG.webDir, url.pathname.slice(1));
      const txt = await fsp.readFile(f, 'utf8').catch(() => null);
      return txt === null ? send(res, 404, 'No encontrado', { 'content-type': 'text/plain; charset=utf-8' }) : send(res, 200, txt, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    }
    if (url.pathname === '/robots.txt') return send(res, 200, robotsTxt(originOf(req)), { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' });
    if (url.pathname === '/sitemap.xml') return send(res, 200, await sitemapXml(originOf(req)), { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' });
    return await page(req, res, url);
  } catch (e) {
    console.error(new Date().toISOString(), req.method, url.pathname, e);
    if (!res.headersSent) sendJson(res, { ok: false, error: 'Error interno del servidor. Inténtalo en unos segundos.' }, 500);
    else res.end();
  }
});

server.listen(CONFIG.port, CONFIG.host, () => console.log(`Cataloko escuchando en http://${CONFIG.host}:${CONFIG.port}`));

// Al apagar o reiniciar, primero se guardan las visitas que estaban en memoria
const stop = () => server.close(() => guardarVisitas().catch(() => {}).finally(() => pool.end().finally(() => process.exit(0))));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
