// Tienda /prueba (copia de Sabores Artesanales J&L para pruebas): estrena la plantilla premium "Relato".
// - Fotos nuevas de cada producto (estudio /vitrina del repo veraz) van primero; las de siempre quedan detrás.
// - Cada producto recibe su video corto.
// - Portada: video nuevo + foto de portada y foto del valle de Rioja (se copian a /uploads/prueba).
// Solo toca la tienda "prueba". La tienda real de Sabores no se toca. No borra nada y no se repite.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SLUG = 'prueba';
const DEMO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/demo/sabores');
const A = '/assets/demo/sabores/';
const U = `/uploads/${SLUG}/`;

// id del producto (sin el "-p" de la copia) → fotos nuevas en orden y su video
const PRODUCTOS = {
  'PROD-1796144847059': ['p01', ['p01-a', 'p01-b', 'amb-ganache']],
  'PROD-1796145154149': ['p02', ['p02-a', 'p02-b', 'amb-uvas']],
  'PROD-1796145571363': ['p03', ['p03-a', 'p03-b', 'amb-uvas']],
  'PROD-1796227234368541': ['p04', ['p04-a', 'p04-b']],
  'PROD-1796575523691303': ['p05', ['p05-a', 'p05-b', 'amb-cacao-fruto']],
  'PROD-1796995828221128': ['p06', ['p06-a']],
  'PROD-1797095643476871': ['p07', ['p07-a', 'p07-b', 'amb-regalo-lazo']],
  'PROD-1797195469092279': ['p08', ['p08-a', 'p08-b', 'amb-cacao-tostado']],
  'PROD-1797195579905611': ['p09', ['p09-a', 'p09-b', 'amb-cacao-fruto']],
  'PROD-1797195678127872': ['p10', ['p10-a', 'p10-b', 'amb-cacao-tostado']],
};
const ARCHIVOS = ['video_sabores-portada.mp4',
  ...['portada_sabores', 'portada_rioja'].flatMap((n) => ['', '-w160', '-w500', '-w900'].map((w) => `${n}${w}.webp`))];

export default async function (c, { uploadsDir }) {
  const t = (await c.query('SELECT banner_url, redes FROM tiendas WHERE slug = $1', [SLUG])).rows[0];
  if (!t) return;
  const redes = t.redes && typeof t.redes === 'object' ? t.redes : {};
  if (redes.plantilla === 'relato') return; // ya hecho

  // Archivos de portada a /uploads/prueba (sin pisar los que existan)
  const dest = path.join(uploadsDir, SLUG);
  await fs.mkdir(dest, { recursive: true });
  for (const f of ARCHIVOS) {
    await fs.copyFile(path.join(DEMO, f), path.join(dest, f), fs.constants.COPYFILE_EXCL).catch((e) => {
      if (e.code !== 'EEXIST' && e.code !== 'ENOENT') throw e;
    });
  }

  // Portada: la foto nueva va primero; la de antes se conserva en la lista de portadas
  const antes = [t.banner_url, ...(Array.isArray(redes.portadas) ? redes.portadas : [])].filter(Boolean);
  const portadas = [`${U}portada_rioja.webp`, ...antes].filter((u, i, a) => a.indexOf(u) === i).slice(0, 5);
  const nuevas = {
    ...redes,
    plantilla: 'relato',
    portadas,
    portada: { ...(redes.portada || {}), video: `${U}video_sabores-portada.mp4` },
  };
  await c.query('UPDATE tiendas SET banner_url = $2, redes = $3, actualizado_en = now() WHERE slug = $1',
    [SLUG, `${U}portada_sabores.webp`, JSON.stringify(nuevas)]);

  for (const [id, [vid, fotos]] of Object.entries(PRODUCTOS)) {
    const r = (await c.query('SELECT imagenes FROM productos WHERE id = $1 AND slug = $2', [`${id}-p`, SLUG])).rows[0];
    if (!r) continue;
    const viejas = Array.isArray(r.imagenes) ? r.imagenes : [];
    const lista = [...fotos.map((f) => `${A}sabores-${f}.webp`), ...viejas]
      .filter((u, i, a) => a.indexOf(u) === i).slice(0, 12);
    await c.query('UPDATE productos SET imagenes = $3, video = $4 WHERE id = $1 AND slug = $2',
      [`${id}-p`, SLUG, JSON.stringify(lista), `${A}sabores-${vid}.mp4`]);
  }
}
