// Tienda /prueba: el cacao hecho con IA no parecía cacao. Se cambia por fotos reales
// (Unsplash, licencia libre) y por fotos de producto sobre granos de cacao reales.
// También estrena videos más suaves (sin temblor) en cada producto y en la portada.
// Archivos con nombre nuevo (-v2) porque los navegadores guardan los anteriores 30 días.
// Solo toca la tienda "prueba". No borra archivos. Se puede repetir sin efecto.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SLUG = 'prueba';
const DEMO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/demo/sabores');
const A = '/assets/demo/sabores/sabores-';
const U = `/uploads/${SLUG}/`;

// id del producto → { foto vieja: foto nueva }, y su video
const PRODUCTOS = {
  'PROD-1796144847059-p': ['p01', { 'p01-b': 'p01-b-v2' }],
  'PROD-1796145154149-p': ['p02', {}],
  'PROD-1796145571363-p': ['p03', {}],
  'PROD-1796227234368541-p': ['p04', {}],
  'PROD-1796575523691303-p': ['p05', { 'p05-a': 'p05-a-v2', 'amb-cacao-fruto': 'real-mazorcas' }],
  'PROD-1796995828221128-p': ['p06', {}],
  'PROD-1797095643476871-p': ['p07', {}],
  'PROD-1797195469092279-p': ['p08', { 'p08-a': 'p08-a-v2', 'amb-cacao-tostado': 'real-granos' }],
  'PROD-1797195579905611-p': ['p09', { 'p09-b': 'p09-b-v2', 'amb-cacao-fruto': 'real-abierto' }],
  'PROD-1797195678127872-p': ['p10', { 'p10-a': 'p10-a-v2', 'amb-cacao-tostado': 'real-manos' }],
};
const ARCHIVOS = ['video_sabores-portada-v2.mp4',
  ...['', '-w160', '-w500', '-w900'].map((w) => `portada_sabores-v2${w}.webp`)];

export default async function (c, { uploadsDir }) {
  const t = (await c.query('SELECT banner_url, redes FROM tiendas WHERE slug = $1', [SLUG])).rows[0];
  if (!t) return;
  const redes = t.redes && typeof t.redes === 'object' ? t.redes : {};

  const dest = path.join(uploadsDir, SLUG);
  await fs.mkdir(dest, { recursive: true });
  for (const f of ARCHIVOS) {
    await fs.copyFile(path.join(DEMO, f), path.join(dest, f), fs.constants.COPYFILE_EXCL).catch((e) => {
      if (e.code !== 'EEXIST' && e.code !== 'ENOENT') throw e;
    });
  }

  // Portada: solo si la dueña no la cambió desde la migración 015
  const portada = redes.portada || {};
  if (portada.video === `${U}video_sabores-portada.mp4`) {
    const nuevas = { ...redes, portada: { ...portada, video: `${U}video_sabores-portada-v2.mp4` } };
    const banner = t.banner_url === `${U}portada_sabores.webp` ? `${U}portada_sabores-v2.webp` : t.banner_url;
    await c.query('UPDATE tiendas SET banner_url = $2, redes = $3, actualizado_en = now() WHERE slug = $1',
      [SLUG, banner, JSON.stringify(nuevas)]);
  }

  for (const [id, [vid, cambios]] of Object.entries(PRODUCTOS)) {
    const r = (await c.query('SELECT imagenes, video FROM productos WHERE id = $1 AND slug = $2', [id, SLUG])).rows[0];
    if (!r) continue;
    const mapa = Object.fromEntries(Object.entries(cambios).map(([a, b]) => [`${A}${a}.webp`, `${A}${b}.webp`]));
    const lista = (Array.isArray(r.imagenes) ? r.imagenes : []).map((u) => mapa[u] || u)
      .filter((u, i, a) => a.indexOf(u) === i);
    const video = r.video === `${A}${vid}.mp4` ? `${A}${vid}-v2.mp4` : r.video;
    await c.query('UPDATE productos SET imagenes = $3, video = $4 WHERE id = $1 AND slug = $2',
      [id, SLUG, JSON.stringify(lista), video]);
  }
}
