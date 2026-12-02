-- Límites por tienda (los edita el super administrador)
ALTER TABLE tiendas ADD COLUMN IF NOT EXISTS limite_mb integer NOT NULL DEFAULT 100;
ALTER TABLE tiendas ADD COLUMN IF NOT EXISTS limite_productos integer NOT NULL DEFAULT 100;
