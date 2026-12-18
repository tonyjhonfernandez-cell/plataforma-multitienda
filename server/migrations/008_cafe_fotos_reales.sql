-- Tienda de ejemplo "Café de Altura" (/cafe): fotos realistas de sus 8 productos
-- (estudio /vitrina del repo veraz). Las fotos anteriores siguen en /uploads/cafe/ (no se borran).
-- Solo toca esa tienda y solo los productos con esos nombres.
UPDATE productos SET imagenes = jsonb_build_array(f.ruta)
FROM (VALUES
  ('Molido natural 250 g',  '/assets/demo/cafe/producto-1-molido-250.webp'),
  ('Molido natural 500 g',  '/assets/demo/cafe/producto-2-molido-500.webp'),
  ('Molido natural 1 kg',   '/assets/demo/cafe/producto-3-molido-1kg.webp'),
  ('Café en grano 500 g',   '/assets/demo/cafe/producto-4-grano-entero.webp'),
  ('Orgánico de Villa Rica','/assets/demo/cafe/producto-5-organico.webp'),
  ('Tostado oscuro',        '/assets/demo/cafe/producto-6-tostado-oscuro.webp'),
  ('Pack regalo cafetero',  '/assets/demo/cafe/producto-7-pack-regalo.webp'),
  ('Kit prensa francesa',   '/assets/demo/cafe/producto-8-cafetera.webp')
) AS f(nombre, ruta)
WHERE productos.slug = 'cafe' AND productos.nombre = f.nombre;
