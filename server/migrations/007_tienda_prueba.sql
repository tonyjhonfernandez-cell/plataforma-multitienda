-- Tienda de prueba "Dulce Aurora" (/prueba): oculta de la portada, con la plantilla premium Giro
-- y acceso rápido para pruebas (usuario 1). Solo toca esa tienda.
UPDATE tiendas SET en_vitrina = false, premium = true,
  redes = jsonb_set(COALESCE(redes, '{}'::jsonb), '{plantilla}', '"giro"')
  WHERE slug = 'prueba';
UPDATE usuarios SET usuario = '1', password_algo = 'argon2', legacy_salt = NULL,
  password_hash = '$argon2id$v=19$m=19456,t=2,p=1$JIATqbpOQbOvkqFaI9pEaQ$0BcyEyGvy/50Hz8esf6TqzUs3dce4YP4UfNo5BuA5ec'
  WHERE slug = 'prueba' AND rol = 'TIENDA' AND NOT EXISTS (SELECT 1 FROM usuarios WHERE usuario = '1');
