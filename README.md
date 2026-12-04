# Cataloko · Plataforma multi-tienda

Catálogos online con pedidos por WhatsApp. Cada tienda tiene su enlace propio: `cataloko.net.pe/<tienda>`.

Todo vive en un servidor propio (Oracle Cloud, Ubuntu 24.04 ARM64): web, API, base de datos PostgreSQL y fotos.
Sin Google Sheets, sin Google Drive y sin Cloudflare.

```
Internet ──► Nginx (80/443, HTTPS de Let's Encrypt)
               ├─ /assets/*   archivos de la web
               ├─ /uploads/*  fotos de las tiendas  (/var/lib/cataloko/uploads)
               └─ resto ────► Node.js (127.0.0.1:3101, servicio systemd "cataloko")
                                 └─ PostgreSQL (base "cataloko")
```

| Parte | Dónde vive |
|---|---|
| Página web (tienda, panel, super admin) | `index.html`, `assets/` |
| Backend (API, sesiones, fotos, vista previa para WhatsApp) | `server/` |
| Base de datos (tablas y cambios) | `server/migrations/*.sql` |
| Instalación del servidor, Nginx, systemd, respaldos | `deploy/` |
| Publicación automática | el servidor revisa GitHub cada 2 minutos (`deploy/auto-update.sh`) y publica lo que pasó las pruebas (`.github/workflows/pruebas.yml`) |
| Guía para pasar de Google/Cloudflare al servidor | [`docs/MIGRACION-ORACLE.md`](docs/MIGRACION-ORACLE.md) |

## Estructura

```
index.html                 Estructura de la página
assets/config.js           Marca, dominio, código de país, WhatsApp de ventas
assets/app.js              Lógica de la web (tienda, panel, super admin)
assets/plantillas.js/.css  Plantillas de tienda (Neón, Vitrina Glass, Artesanal, Boutique, Mercado, Editorial)
assets/fonts/              Tipografías propias (generado por scripts/gen-fonts.js)
assets/vendor/             Íconos (generado) y copia fija de glass-ui
server/src/server.js       Servidor HTTP: /api, páginas con vista previa para WhatsApp
server/src/acciones.js     Acciones de la API (tiendas, productos, categorías, super admin)
server/src/auth.js         Contraseñas (argon2) y sesiones
server/src/images.js       Fotos en disco (WebP en varios tamaños)
server/scripts/            migrate.js (base de datos), migrar-desde-google.js (una vez), admin.js
deploy/                    setup-servidor.sh, nginx, systemd, auto-update.sh, backup.sh, https.sh, remote-deploy.sh
apps-script/Code.gs        Backend anterior (Google). Se usa solo para la migración de datos
```

## Hacer cambios

```bash
npm install
npm run build        # regenera assets/app.css, assets/fonts y assets/vendor/icons.js
```

Si cambias clases de Tailwind en `index.html`, `assets/app.js` o `assets/plantillas.js`, ejecuta `npm run build`
y sube también `assets/`. La verificación de GitHub avisa si se te olvidó.

**Probar en tu computadora** (necesitas PostgreSQL):

```bash
cd server && npm install
DATABASE_URL=postgres://usuario:clave@localhost/cataloko node scripts/migrate.js
DATABASE_URL=postgres://usuario:clave@localhost/cataloko node scripts/admin.js crear-admin admin
DATABASE_URL=postgres://usuario:clave@localhost/cataloko SERVE_STATIC=1 node src/server.js
```

y abre http://localhost:3101

## Publicar

No hay que hacer nada: cada 2 minutos el servidor revisa la rama configurada en GitHub (`DEPLOY_BRANCH` en
`/etc/cataloko/cataloko.env`). Si hay un cambio nuevo y la prueba **"Pruebas del backend"** salió bien, lo descarga
a una carpeta nueva, instala dependencias, aplica los cambios de la base de datos y reinicia el servicio. Si la
versión nueva no responde, vuelve sola a la anterior. No usa llaves ni secretos (el repositorio es público).

## Registro con Koko

En la portada, **Koko** (la mascota) ayuda a las nuevas clientas a crear su tienda sola: nombre, enlace, WhatsApp,
usuario y contraseña. La tienda queda activa y entra directo a su panel. Koko **no** cambia ni recupera contraseñas:
eso lo hace el super administrador. Frenos: máximo 3 tiendas por día desde una misma conexión y un campo trampa
para robots. Para cerrar el registro: `REGISTRO_ABIERTO=0` en `/etc/cataloko/cataloko.env` y `sudo systemctl restart cataloko`.

## Plantillas

Cada tienda elige su plantilla en **Diseño** (se guarda en `tiendas.redes` → `plantilla`, `variante`, `logo`).
Para probar una plantilla sin guardar: `/<tienda>?plantilla=neon` (también `&variante=verde`, `&logo=xl`, `&forma=circulo`).
Para actualizar glass-ui: copia `glass-ui.js` del repositorio a `assets/vendor/glass-ui.js` y anota la versión en la primera línea.

## Rendimiento y seguridad

- El catálogo de cada tienda se guarda en memoria del servidor y se renueva al guardar cambios en el panel.
- Las fotos se guardan en WebP en 4 anchos (160, 500, 900 y 1600 px) y el navegador pide el tamaño justo.
- Contraseñas con argon2; las que vinieron de Google se convierten solas al primer ingreso. Freno a quien intenta adivinar claves.
- El backend solo escucha dentro del servidor (127.0.0.1); afuera solo responde Nginx.
- Respaldo diario de la base de datos (14 días) y semanal de las fotos (4 semanas) en `/var/backups/cataloko`.
