-- Tienda de ejemplo "Café de Altura" (/cafe): logo nuevo (montañas andinas y un grano de café
-- que sale como sol, en los colores de la tienda). El logo anterior sigue en /uploads/cafe/ (no se borra).
-- Solo toca esa tienda.
UPDATE tiendas SET logo_url = '/assets/demo/cafe/logo-cafe-de-altura.webp'
WHERE slug = 'cafe';
