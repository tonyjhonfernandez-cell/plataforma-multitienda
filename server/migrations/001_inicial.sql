-- Cataloko · esquema inicial (equivale a las 4 pestañas de Google Sheets)

-- Tiendas (antes: Config_Tiendas)
CREATE TABLE tiendas (
  slug            text PRIMARY KEY,
  nombre          text NOT NULL,
  slogan          text NOT NULL DEFAULT '',
  logo_url        text NOT NULL DEFAULT '',
  banner_url      text NOT NULL DEFAULT '',
  color_primario  text NOT NULL DEFAULT '#0F4C81',
  color_acento    text NOT NULL DEFAULT '#E11D48',
  color_fondo     text NOT NULL DEFAULT '#F8FAFC',
  whatsapp        text NOT NULL DEFAULT '',
  -- Redes, fondo, plantilla, logo, ubicación, pagos, entrega y horario (igual que Redes_JSON)
  redes           jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);

-- Usuarios (antes: Usuarios). Las tiendas tienen slug = su tienda; el super admin usa 'MASTER'.
CREATE TABLE usuarios (
  id             text PRIMARY KEY,
  slug           text NOT NULL,
  rol            text NOT NULL CHECK (rol IN ('SUPER_ADMIN', 'TIENDA')),
  usuario        text NOT NULL UNIQUE,
  -- argon2: hash moderno. sha256-salt: hash traído de Google Sheets; se cambia a argon2 al iniciar sesión.
  password_hash  text NOT NULL,
  password_algo  text NOT NULL DEFAULT 'argon2' CHECK (password_algo IN ('argon2', 'sha256-salt')),
  legacy_salt    text,
  estado         text NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'SUSPENDIDO')),
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX usuarios_slug_idx ON usuarios (slug);

-- Categorías (antes: Categorias)
CREATE TABLE categorias (
  id      text PRIMARY KEY,
  slug    text NOT NULL REFERENCES tiendas (slug) ON DELETE CASCADE,
  nombre  text NOT NULL,
  imagen  text NOT NULL DEFAULT '',
  orden   integer NOT NULL DEFAULT 1,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX categorias_slug_idx ON categorias (slug, orden);

-- Productos (antes: Productos). id_cat sin llave foránea: al borrar una categoría el producto se conserva (como antes).
CREATE TABLE productos (
  id               text PRIMARY KEY,
  slug             text NOT NULL REFERENCES tiendas (slug) ON DELETE CASCADE,
  posicion         bigserial,
  fecha            timestamptz NOT NULL DEFAULT now(),
  nombre           text NOT NULL,
  id_cat           text NOT NULL DEFAULT '',
  precio           numeric(12, 2) NOT NULL DEFAULT 0,
  precio_anterior  numeric(12, 2) NOT NULL DEFAULT 0,
  descripcion      text NOT NULL DEFAULT '',
  imagenes         jsonb NOT NULL DEFAULT '[]'::jsonb,
  destacado        boolean NOT NULL DEFAULT false,
  estado           text NOT NULL DEFAULT 'ACTIVO' CHECK (estado IN ('ACTIVO', 'AGOTADO'))
);
CREATE INDEX productos_slug_idx ON productos (slug, posicion);

-- Sesiones del panel (antes: tokens en la caché de Apps Script). Se guarda solo el hash del token.
CREATE TABLE sesiones (
  token_hash  text PRIMARY KEY,
  usuario_id  text NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
  expira      timestamptz NOT NULL,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sesiones_expira_idx ON sesiones (expira);
