-- El super administrador puede cambiar la URL (slug) de una tienda.
-- Las categorías y productos siguen a la tienda al cambiar su slug.
ALTER TABLE categorias DROP CONSTRAINT IF EXISTS categorias_slug_fkey,
  ADD CONSTRAINT categorias_slug_fkey FOREIGN KEY (slug) REFERENCES tiendas (slug) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE productos DROP CONSTRAINT IF EXISTS productos_slug_fkey,
  ADD CONSTRAINT productos_slug_fkey FOREIGN KEY (slug) REFERENCES tiendas (slug) ON DELETE CASCADE ON UPDATE CASCADE;
-- Enlaces viejos: quien entra con la URL anterior es llevado a la nueva
CREATE TABLE IF NOT EXISTS urls_antiguas (
  slug      text PRIMARY KEY,
  nuevo     text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);
