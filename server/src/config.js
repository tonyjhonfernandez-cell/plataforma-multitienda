// Configuración del servidor (viene de /etc/cataloko/cataloko.env en producción)
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const CONFIG = {
  port: Number(process.env.PORT || 3101),
  host: process.env.HOST || '127.0.0.1', // solo accesible desde el propio servidor (Nginx hace de puerta)
  databaseUrl: process.env.DATABASE_URL || 'postgres://cataloko@localhost/cataloko',
  uploadsDir: process.env.UPLOADS_DIR || path.resolve(here, '..', '..', 'uploads'),
  webDir: process.env.WEB_DIR || path.resolve(here, '..', '..'), // carpeta con index.html y assets/
  // En el servidor Nginx entrega /assets y /uploads; en pruebas locales lo hace Node
  serveStatic: process.env.SERVE_STATIC === '1',
  sessionHours: Number(process.env.SESSION_HOURS || 12),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 12),
  // Videos de portada: se suben por partes (cada parte cabe en el límite de Nginx), hasta este total
  maxVideoMb: Number(process.env.MAX_VIDEO_MB || 50),
  codigoPais: '51'
};
