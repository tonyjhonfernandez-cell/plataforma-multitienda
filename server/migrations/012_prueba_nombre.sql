-- La copia de Sabores Artesanales en /prueba se llama "Prueba". Solo toca esa tienda.
UPDATE tiendas SET nombre = 'Prueba', actualizado_en = now() WHERE slug = 'prueba';
