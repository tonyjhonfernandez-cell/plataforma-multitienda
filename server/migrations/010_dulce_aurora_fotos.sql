-- Tienda de ejemplo "Dulce Aurora" (/prueba): foto nueva de cada postre, sin fondo
-- (estudio /vitrina del repo veraz). Se pone primera y las fotos anteriores se conservan detrás.
-- Solo toca esa tienda, solo esos productos y no se repite si ya está.
UPDATE productos SET imagenes = jsonb_build_array(f.ruta) || productos.imagenes
FROM (VALUES
  ('Tres leches de vainilla',        '/assets/demo/prueba/producto-1-tres-leches.webp'),
  ('Torta de chocolate húmeda',      '/assets/demo/prueba/producto-2-torta-chocolate.webp'),
  ('Suspiro a la limeña',            '/assets/demo/prueba/producto-3-suspiro-limena.webp'),
  ('Picarones con miel de chancaca', '/assets/demo/prueba/producto-4-picarones.webp'),
  ('Arroz con leche y mazamorra',    '/assets/demo/prueba/producto-5-arroz-con-leche.webp'),
  ('Caja de alfajores x12',          '/assets/demo/prueba/producto-6-alfajores.webp')
) AS f(nombre, ruta)
WHERE productos.slug = 'prueba' AND productos.nombre = f.nombre
  AND NOT (productos.imagenes ? f.ruta);
