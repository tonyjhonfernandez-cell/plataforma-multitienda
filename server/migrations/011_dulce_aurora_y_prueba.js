// 1) La tienda de prueba "Dulce Aurora" pasa de /prueba a su propia dirección: /dulce-aurora
//    (con sus productos, fotos, visitas y su mismo usuario y contraseña).
// 2) /prueba pasa a ser una COPIA de "Sabores Artesanales J&L" con todas sus fotos copiadas.
//    La tienda original no se toca: solo se lee y sus fotos se copian (nunca se mueven).
// Solo se copian archivos: no se borra ninguna foto. Si ya se hizo, no hace nada.
import fs from 'node:fs/promises';
import path from 'node:path';

const VIEJO = 'prueba';
const NUEVO = 'dulce-aurora';
const ORIGEN = 'sabores-artesanales-l-s';

/** Copia la carpeta de fotos sin pisar archivos que ya existan. */
async function copiarFotos(uploadsDir, desde, hasta) {
  const src = path.join(uploadsDir, desde);
  if (!(await fs.stat(src).then((s) => s.isDirectory(), () => false))) return;
  await fs.cp(src, path.join(uploadsDir, hasta), { recursive: true, force: false, errorOnExist: false });
}

export default async function (c, { uploadsDir }) {
  const existe = async (slug) => (await c.query('SELECT 1 FROM tiendas WHERE slug = $1', [slug])).rowCount > 0;
  if (!(await existe(VIEJO)) || (await existe(NUEVO))) return;

  // 1) Dulce Aurora → /dulce-aurora (como "Cambiar URL" del super administrador, pero sin redirigir /prueba)
  await copiarFotos(uploadsDir, VIEJO, NUEVO);
  const a = `/uploads/${VIEJO}/`;
  const b = `/uploads/${NUEVO}/`;
  await c.query('UPDATE tiendas SET slug = $2 WHERE slug = $1', [VIEJO, NUEVO]); // categorías y productos lo siguen solos
  await c.query('UPDATE usuarios SET slug = $2 WHERE slug = $1', [VIEJO, NUEVO]);
  await c.query(`UPDATE tiendas SET logo_url = replace(logo_url, $1, $2), banner_url = replace(banner_url, $1, $2),
      redes = replace(redes::text, $1, $2)::jsonb WHERE slug = $3`, [a, b, NUEVO]);
  await c.query('UPDATE categorias SET imagen = replace(imagen, $1, $2) WHERE slug = $3', [a, b, NUEVO]);
  await c.query('UPDATE productos SET imagenes = replace(imagenes::text, $1, $2)::jsonb WHERE slug = $3', [a, b, NUEVO]);
  await c.query('UPDATE visitas SET slug = $2 WHERE slug = $1', [VIEJO, NUEVO]);
  await c.query('UPDATE urls_antiguas SET nuevo = $2 WHERE nuevo = $1', [VIEJO, NUEVO]);
  await c.query('DELETE FROM urls_antiguas WHERE slug = $1', [VIEJO]); // /prueba vuelve a ser una tienda

  // 2) /prueba = copia de Sabores Artesanales (si esa tienda existe)
  if (!(await existe(ORIGEN))) return;
  await copiarFotos(uploadsDir, ORIGEN, VIEJO);
  const o = `/uploads/${ORIGEN}/`;
  const p = `/uploads/${VIEJO}/`;
  // Los pedidos de prueba llegan al WhatsApp de la tienda de prueba, no al de la dueña de Sabores
  const wa = (await c.query('SELECT whatsapp FROM tiendas WHERE slug = $1', [NUEVO])).rows[0].whatsapp;
  await c.query(`INSERT INTO tiendas
      SELECT (jsonb_populate_record(NULL::tiendas, replace(to_jsonb(t)::text, $2, $3)::jsonb
        || jsonb_build_object('slug', $4::text, 'whatsapp', $5::text, 'en_vitrina', false,
                              'creado_en', now(), 'actualizado_en', now()))).*
      FROM tiendas t WHERE t.slug = $1`, [ORIGEN, o, p, VIEJO, wa]);
  await c.query(`INSERT INTO categorias
      SELECT (jsonb_populate_record(NULL::categorias, replace(to_jsonb(x)::text, $2, $3)::jsonb
        || jsonb_build_object('id', x.id || '-p', 'slug', $4::text))).*
      FROM categorias x WHERE x.slug = $1 ON CONFLICT (id) DO NOTHING`, [ORIGEN, o, p, VIEJO]);
  await c.query(`INSERT INTO productos
      SELECT (jsonb_populate_record(NULL::productos, replace(to_jsonb(x)::text, $2, $3)::jsonb
        || jsonb_build_object('id', x.id || '-p', 'slug', $4::text,
                              'id_cat', CASE WHEN x.id_cat = '' THEN '' ELSE x.id_cat || '-p' END))).*
      FROM productos x WHERE x.slug = $1 ON CONFLICT (id) DO NOTHING`, [ORIGEN, o, p, VIEJO]);
  // Acceso al panel de /prueba: usuario "prueba" con la misma contraseña que la tienda de prueba de siempre
  await c.query(`INSERT INTO usuarios (id, slug, rol, usuario, password_hash, password_algo, legacy_salt)
      SELECT 'USR-PRUEBA-COPIA', $1, 'TIENDA', 'prueba', password_hash, password_algo, legacy_salt
      FROM usuarios WHERE slug = $2 AND rol = 'TIENDA'
        AND NOT EXISTS (SELECT 1 FROM usuarios WHERE usuario = 'prueba' OR id = 'USR-PRUEBA-COPIA')
      LIMIT 1`, [VIEJO, NUEVO]);
}
