-- Plantillas premium: solo el super administrador las habilita para una tienda
ALTER TABLE tiendas ADD COLUMN IF NOT EXISTS premium boolean NOT NULL DEFAULT false;
