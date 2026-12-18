-- El super administrador puede ocultar una tienda de la portada (tiendas de prueba o demostración)
ALTER TABLE tiendas ADD COLUMN IF NOT EXISTS en_vitrina boolean NOT NULL DEFAULT true;
