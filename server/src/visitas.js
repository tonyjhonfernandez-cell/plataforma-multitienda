// Contador de visitas por catálogo y por día.
// Privacidad: no se guarda la IP ni el navegador. Solo se usa en memoria un resumen cifrado
// (con una clave que cambia cada día y nunca se guarda) para no contar dos veces a la misma persona.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { q } from './db.js';
import { CONFIG } from './config.js';
import { usoTienda } from './espacio.js';

const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|curl|wget|python|headless|lighthouse|monitor/i;
const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaLima = (d = new Date()) => fmtDia.format(d); // AAAA-MM-DD en hora de Perú

let diaActual = diaLima();
let sal = crypto.randomBytes(16);
let vistos = new Set();
const pendientes = new Map(); // "dia|slug" -> { vistas, visitantes }

/** Cuenta una visita. Devuelve false si no se contó (robot, dato raro o demasiados en memoria). */
export function contarVisita(slug, ip, ua) {
  slug = String(slug || '');
  if (!/^(_portada|[a-z0-9][a-z0-9-]{1,79})$/.test(slug)) return false;
  if (!ua || BOTS.test(ua)) return false;
  const dia = diaLima();
  if (dia !== diaActual) { diaActual = dia; sal = crypto.randomBytes(16); vistos = new Set(); }
  const k = `${dia}|${slug}`;
  if (!pendientes.has(k) && pendientes.size > 5000) return false;
  const fila = pendientes.get(k) || { vistas: 0, visitantes: 0 };
  fila.vistas++;
  const h = crypto.createHmac('sha256', sal).update(`${ip}|${ua}|${slug}`).digest('base64url').slice(0, 16);
  if (!vistos.has(h) && vistos.size < 300000) { vistos.add(h); fila.visitantes++; }
  pendientes.set(k, fila);
  return true;
}

/** Guarda en la base lo acumulado (solo catálogos que existen). */
export async function guardarVisitas() {
  if (!pendientes.size) return;
  const filas = [...pendientes.entries()];
  pendientes.clear();
  for (const [k, f] of filas) {
    const [dia, slug] = k.split('|');
    await q(`INSERT INTO visitas (dia, slug, vistas, visitantes)
      SELECT $1, $2, $3, $4 WHERE $2 = '_portada' OR EXISTS (SELECT 1 FROM tiendas WHERE slug = $2)
      ON CONFLICT (dia, slug) DO UPDATE SET vistas = visitas.vistas + EXCLUDED.vistas, visitantes = visitas.visitantes + EXCLUDED.visitantes`,
    [dia, slug, f.vistas, f.visitantes]).catch(() => {});
  }
}
setInterval(() => { guardarVisitas().catch(() => {}); }, 60 * 1000).unref();

/* ---------- Estado del servidor (disco, memoria, base de datos, fotos) ---------- */
let fotosCache = { t: 0, bytes: 0, archivos: 0, eliminadas: 0, programa: 0 };
/** Suma lo que pesa una carpeta (sin entrar en las carpetas de `excluir`). */
function medirCarpeta(dir, excluir = []) {
  let bytes = 0, archivos = 0;
  const fuera = new Set(excluir.map((x) => path.resolve(x)));
  const pila = [dir];
  while (pila.length) {
    const d = pila.pop();
    let items = [];
    try { items = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { continue; }
    for (const it of items) {
      const p = path.join(d, it.name);
      if (it.isDirectory()) { if (!fuera.has(path.resolve(p))) pila.push(p); }
      else if (it.isFile()) { try { bytes += fs.statSync(p).size; archivos++; } catch (e) {} }
    }
  }
  return { bytes, archivos };
}

function memoria() {
  try {
    const txt = fs.readFileSync('/proc/meminfo', 'utf8');
    const kb = (n) => Number((txt.match(new RegExp(`^${n}:\\s+(\\d+)`, 'm')) || [])[1] || 0) * 1024;
    const total = kb('MemTotal'), disponible = kb('MemAvailable');
    if (total) return { total, disponible };
  } catch (e) {}
  return { total: os.totalmem(), disponible: os.freemem() };
}

export async function estadoServidor() {
  let disco = null;
  try {
    const s = await fs.promises.statfs(CONFIG.uploadsDir);
    disco = { total: s.blocks * s.bsize, libre: s.bavail * s.bsize };
  } catch (e) {}
  if (Date.now() - fotosCache.t > 10 * 60 * 1000) {
    const total = medirCarpeta(CONFIG.uploadsDir);
    fotosCache = {
      t: Date.now(), ...total,
      // Fotos de productos borrados: se guardan aparte para poder recuperarlas
      eliminadas: medirCarpeta(path.join(CONFIG.uploadsDir, '_eliminadas')).bytes,
      // El programa de Cataloko instalado (página, servidor y sus librerías), sin contar las fotos
      programa: medirCarpeta(path.resolve(CONFIG.webDir), [CONFIG.uploadsDir, path.join(CONFIG.webDir, '.git')]).bytes
    };
  }
  // Fotos que las tiendas usan de verdad (lo mismo que ve cada tienda en su panel)
  let enUso = 0;
  for (const r of (await q('SELECT slug FROM tiendas')).rows) {
    const u = await usoTienda(r.slug).catch(() => null);
    if (u) enUso += u.bytes;
  }
  const bd = Number((await q('SELECT pg_database_size(current_database()) AS b')).rows[0].b);
  return {
    disco,
    memoria: memoria(),
    appMemoria: process.memoryUsage().rss,
    baseDatos: bd,
    fotos: {
      bytes: fotosCache.bytes, archivos: fotosCache.archivos, enUso,
      eliminadas: fotosCache.eliminadas,
      sinUso: Math.max(0, fotosCache.bytes - fotosCache.eliminadas - enUso)
    },
    programa: fotosCache.programa,
    encendidoDesde: Math.round(os.uptime()),
    carga: os.loadavg().map((x) => Math.round(x * 100) / 100),
    nucleos: os.cpus().length
  };
}

/** Visitas para el tablero del super administrador. */
export async function estadisticasVisitas() {
  await guardarVisitas();
  const hoy = diaLima();
  const hace = (n) => diaLima(new Date(Date.now() - n * 86400000));
  const desde30 = hace(29), desde7 = hace(6), ayer = hace(1);
  const serie = (await q(`SELECT to_char(dia, 'YYYY-MM-DD') AS dia, sum(vistas)::int AS vistas, sum(visitantes)::int AS visitantes
    FROM visitas WHERE dia >= $1 AND slug <> '_portada' GROUP BY dia`, [desde30])).rows;
  const porDia = Object.fromEntries(serie.map((r) => [r.dia, r]));
  const dias = Array.from({ length: 30 }, (_, i) => hace(29 - i)).map((d) => ({ dia: d, vistas: (porDia[d] || {}).vistas || 0, visitantes: (porDia[d] || {}).visitantes || 0 }));
  const filas = (await q(`SELECT v.slug, t.nombre,
      coalesce(sum(v.visitantes) FILTER (WHERE v.dia = $1), 0)::int AS hoy,
      coalesce(sum(v.visitantes) FILTER (WHERE v.dia = $2), 0)::int AS ayer,
      coalesce(sum(v.visitantes) FILTER (WHERE v.dia >= $3), 0)::int AS d7,
      coalesce(sum(v.visitantes) FILTER (WHERE v.dia >= $4), 0)::int AS d30,
      coalesce(sum(v.visitantes), 0)::int AS total,
      coalesce(sum(v.vistas), 0)::int AS vistas_total
    FROM visitas v LEFT JOIN tiendas t ON t.slug = v.slug GROUP BY v.slug, t.nombre ORDER BY d30 DESC, total DESC`, [hoy, ayer, desde7, desde30])).rows;
  const portada = filas.find((f) => f.slug === '_portada') || { hoy: 0, ayer: 0, d7: 0, d30: 0, total: 0 };
  return { hoy, dias, porTienda: filas.filter((f) => f.slug !== '_portada'), portada };
}

/* ---------- Conectados ahora ----------
   Cada página abierta avisa cada 45 s ("pulso"). Se considera conectada si avisó en los últimos 2 minutos.
   Solo en memoria: no se guarda nada en la base ni datos personales. */
const EN_LINEA_MS = 2 * 60 * 1000;
const presentes = new Map(); // id cifrado -> { slug, panel, usuario, t }
let salPulso = crypto.randomBytes(16);
setInterval(() => {
  const lim = Date.now() - EN_LINEA_MS;
  for (const [k, v] of presentes) if (v.t < lim) presentes.delete(k);
}, 30 * 1000).unref();
setInterval(() => { salPulso = crypto.randomBytes(16); presentes.clear(); }, 24 * 60 * 60 * 1000).unref();

/** sesion: { usuario, rol, slug } si la persona está en su panel con sesión iniciada. */
export function registrarPulso({ slug, pestana, ip, ua, sesion }) {
  slug = String(slug || '');
  if (!/^(_portada|_panel|[a-z0-9][a-z0-9-]{1,79})$/.test(slug)) return false;
  if (!ua || BOTS.test(ua)) return false;
  const tab = String(pestana || '').slice(0, 40);
  const id = crypto.createHmac('sha256', salPulso).update(`${ip}|${ua}|${tab}`).digest('base64url').slice(0, 18);
  if (!presentes.has(id) && presentes.size > 20000) return false;
  presentes.set(id, {
    slug: slug === '_panel' && !sesion ? '_portada' : slug,
    panel: slug === '_panel' && !!sesion,
    usuario: sesion ? sesion.usuario : '',
    rol: sesion ? sesion.rol : '',
    tienda: sesion ? sesion.slug : '',
    t: Date.now()
  });
  return true;
}

export async function conectadosAhora() {
  const lim = Date.now() - EN_LINEA_MS;
  const activos = [...presentes.values()].filter((v) => v.t >= lim);
  const visitantes = activos.filter((v) => !v.panel);
  const porSlug = {};
  visitantes.forEach((v) => { porSlug[v.slug] = (porSlug[v.slug] || 0) + 1; });
  const slugs = Object.keys(porSlug).filter((s) => s !== '_portada');
  const nombres = slugs.length ? Object.fromEntries((await q('SELECT slug, nombre FROM tiendas WHERE slug = ANY($1)', [slugs])).rows.map((r) => [r.slug, r.nombre])) : {};
  const paneles = {};
  activos.filter((v) => v.panel).forEach((v) => { paneles[v.usuario] = { usuario: v.usuario, rol: v.rol, slug: v.tienda }; });
  return {
    total: activos.length,
    visitantes: visitantes.length,
    portada: porSlug._portada || 0,
    porTienda: slugs.map((s) => ({ slug: s, nombre: nombres[s] || s, n: porSlug[s] })).sort((a, b) => b.n - a.n),
    enPanel: Object.values(paneles).sort((a, b) => a.usuario.localeCompare(b.usuario))
  };
}
