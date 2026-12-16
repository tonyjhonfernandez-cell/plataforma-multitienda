// Espacio que usa cada tienda y sus límites.
// Solo cuentan las fotos que la tienda usa de verdad (productos, categorías, logo, portadas, figura, fondo, QR).
// Las fotos que quedaron sin usar (por ejemplo, de productos borrados) no le restan espacio y, después de
// un día, se mueven a uploads/_eliminadas/<tienda>/ (no se borran: se pueden recuperar).
import fs from 'node:fs/promises';
import path from 'node:path';
import { q } from './db.js';
import { CONFIG } from './config.js';

const MB = 1024 * 1024;
const cache = new Map(); // slug -> { t, uso }
const baseDe = (nombre) => nombre.replace(/(-w\d+|-og)?\.(webp|jpe?g|png|mp4|webm)$/i, '');
const okSlug = (s) => /^[a-z0-9][a-z0-9-]*$/.test(s);

/** Nombres (sin extensión) de las fotos que la tienda usa. */
async function fotosEnUso(slug) {
  const t = (await q('SELECT logo_url, banner_url, redes FROM tiendas WHERE slug = $1', [slug])).rows[0];
  const urls = [];
  if (t) {
    urls.push(t.logo_url, t.banner_url);
    const r = t.redes || {};
    if (Array.isArray(r.portadas)) urls.push(...r.portadas);
    if (r.fondo && r.fondo.url) urls.push(r.fondo.url);
    if (r.figura) urls.push(r.figura);
    if (r.figuras && typeof r.figuras === 'object') urls.push(...Object.values(r.figuras));
    if (r.pago && r.pago.qr) urls.push(r.pago.qr);
    if (r.portada && r.portada.video) urls.push(r.portada.video);
  }
  (await q('SELECT imagen FROM categorias WHERE slug = $1', [slug])).rows.forEach((c) => urls.push(c.imagen));
  (await q('SELECT imagenes FROM productos WHERE slug = $1', [slug])).rows.forEach((p) => { if (Array.isArray(p.imagenes)) urls.push(...p.imagenes); });
  const pref = `/uploads/${slug}/`;
  return new Set(urls.filter((u) => typeof u === 'string' && u.startsWith(pref)).map((u) => baseDe(u.slice(pref.length))));
}

async function archivos(slug) {
  const dir = path.join(CONFIG.uploadsDir, slug);
  const items = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const out = [];
  for (const it of items) {
    if (!it.isFile()) continue;
    const st = await fs.stat(path.join(dir, it.name)).catch(() => null);
    if (st) out.push({ nombre: it.name, base: baseDe(it.name), bytes: st.size, mtime: st.mtimeMs });
  }
  return out;
}

/** { bytes (en uso), fotos, bytesSinUso, productos, limiteMb, limiteProductos } */
export async function usoTienda(slug, { fresco = false } = {}) {
  const c = cache.get(slug);
  if (!fresco && c && Date.now() - c.t < 2 * 60 * 1000) return c.uso;
  const t = (await q('SELECT limite_mb, limite_productos, (SELECT count(*)::int FROM productos p WHERE p.slug = $1) AS productos FROM tiendas WHERE slug = $1', [slug])).rows[0];
  if (!t) return null;
  const enUso = await fotosEnUso(slug);
  let bytes = 0, bytesSinUso = 0;
  const bases = new Set();
  for (const f of await archivos(slug)) {
    if (enUso.has(f.base)) { bytes += f.bytes; bases.add(f.base); } else bytesSinUso += f.bytes;
  }
  const uso = { bytes, fotos: bases.size, bytesSinUso, productos: t.productos, limiteMb: t.limite_mb, limiteProductos: t.limite_productos };
  cache.set(slug, { t: Date.now(), uso });
  return uso;
}
export const olvidarUso = (slug) => cache.delete(slug);

export function mensajeLimite(tipo, uso) {
  return tipo === 'productos'
    ? `Llegaste al límite de ${uso.limiteProductos} producto${uso.limiteProductos === 1 ? '' : 's'} de tu tienda. Escríbenos por WhatsApp para pedir una ampliación.`
    : `Llegaste al límite de espacio para fotos de tu tienda (${uso.limiteMb} MB). Escríbenos por WhatsApp para pedir una ampliación.`;
}

/** ¿Puede guardar una foto nueva de este tamaño? Cuenta también lo subido y aún no guardado (con un margen). */
export async function cabeFoto(slug, bytesNuevos) {
  const uso = await usoTienda(slug, { fresco: true });
  if (!uso) return { ok: false, uso };
  const limite = uso.limiteMb * MB;
  if (uso.bytes + bytesNuevos > limite) return { ok: false, uso };
  if (uso.bytes + uso.bytesSinUso + bytesNuevos > limite * 1.5) return { ok: false, uso, pendientes: true };
  return { ok: true, uso };
}

export async function cabeProducto(slug) {
  const uso = await usoTienda(slug, { fresco: true });
  return { ok: !!uso && uso.productos < uso.limiteProductos, uso };
}

/** Mueve a _eliminadas/ las fotos sin usar con más de un día. */
export async function limpiarFotosSinUso() {
  const raiz = CONFIG.uploadsDir;
  const tiendas = (await fs.readdir(raiz, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && okSlug(d.name)).map((d) => d.name);
  const existen = new Set((await q('SELECT slug FROM tiendas')).rows.map((r) => r.slug));
  let movidas = 0;
  for (const slug of tiendas) {
    if (!existen.has(slug)) continue;
    const enUso = await fotosEnUso(slug);
    const viejo = Date.now() - 24 * 60 * 60 * 1000;
    for (const f of await archivos(slug)) {
      if (enUso.has(f.base) || f.mtime > viejo) continue;
      const dest = path.join(raiz, '_eliminadas', slug);
      await fs.mkdir(dest, { recursive: true });
      await fs.rename(path.join(raiz, slug, f.nombre), path.join(dest, f.nombre)).then(() => { movidas++; }).catch(() => {});
    }
    olvidarUso(slug);
  }
  return movidas;
}
if (process.env.NODE_ENV !== 'test') {
  setTimeout(() => { limpiarFotosSinUso().catch(() => {}); }, 10 * 60 * 1000).unref();
  setInterval(() => { limpiarFotosSinUso().catch(() => {}); }, 24 * 60 * 60 * 1000).unref();
}
