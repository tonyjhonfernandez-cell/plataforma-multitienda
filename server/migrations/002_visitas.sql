-- Visitas por catálogo y por día (sin datos personales: no se guardan IP ni navegadores).
-- slug '_portada' = la página principal de Cataloko.
CREATE TABLE IF NOT EXISTS visitas (
  dia date NOT NULL,
  slug text NOT NULL,
  vistas integer NOT NULL DEFAULT 0,
  visitantes integer NOT NULL DEFAULT 0,
  PRIMARY KEY (dia, slug)
);
CREATE INDEX IF NOT EXISTS visitas_slug ON visitas (slug, dia);
