-- Cada producto puede tener un video corto (lo muestran las plantillas premium que lo usan).
ALTER TABLE productos ADD COLUMN IF NOT EXISTS video text NOT NULL DEFAULT '';
-- /prueba es el mismo negocio que Sabores Artesanales: vuelve su nombre y su logo (copiado en /uploads/prueba/).
-- Solo cambia el usuario de acceso ("prueba"). La tienda original no se toca.
UPDATE tiendas p SET nombre = o.nombre, logo_url = replace(o.logo_url, '/uploads/sabores-artesanales-l-s/', '/uploads/prueba/'),
  actualizado_en = now()
FROM tiendas o WHERE p.slug = 'prueba' AND o.slug = 'sabores-artesanales-l-s';
