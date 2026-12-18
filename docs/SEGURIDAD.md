# Auditoría de seguridad — Cataloko

Fecha: 2 de diciembre de 2026 · Rama `migracion-oracle`

## Plan aplicado

| # | Control | Herramienta | Resultado |
|---|---|---|---|
| 1 | Claves, contraseñas y tokens en el código **y en todo el historial** (40 commits, todas las ramas) | gitleaks 8.21 · detect-secrets | **Nada expuesto.** 4 + 10 avisos revisados: falsas alarmas (texto de ayuda, nombres de columnas, datos de prueba) |
| 2 | Librerías con vulnerabilidades conocidas | `npm audit` | Servidor: **0**. Web: 8 (de `@google/clasp`, ya sin uso) → **eliminada → 0** |
| 3 | Análisis estático | Semgrep (reglas oficiales JavaScript, Node, Nginx, Bash, secretos) | 2 problemas reales corregidos; el resto revisado |
| 4 | Revisión manual: permisos, SQL, XSS, subida de fotos, sesiones, login | lectura + pruebas que intentan romper cada control | 5 mejoras aplicadas (abajo) |
| 5 | Cabeceras de seguridad | servidor Node + Nginx | CSP, HSTS, Permissions-Policy; 0 bloqueos en todas las páginas y plantillas |
| 6 | Cadena de suministro (GitHub) | API de GitHub | Actions fijadas por commit, permisos de solo lectura, Dependabot |

## Lo que estaba bien

- Todas las consultas a la base de datos usan parámetros: **no hay inyección SQL**.
- Contraseñas cifradas con **argon2**; las antiguas de Google se convierten solas al entrar.
- Cada tienda solo puede leer y cambiar **lo suyo** (probado: una tienda que envía el nombre de otra solo cambia la propia).
- Freno a quien intenta adivinar claves (8 intentos fallidos en 15 minutos).
- Las fotos se validan con `sharp` (solo imágenes reales) y el nombre del archivo lo pone el servidor.
- La base de datos solo escucha dentro del servidor y su contraseña se genera al azar en la instalación
  (archivo `/etc/cataloko/cataloko.env`, solo lo lee Cataloko).
- El servicio corre con un usuario propio y con el sistema de archivos en solo lectura (systemd).
- GitHub ya tenía activos el escaneo de secretos y la **protección al hacer push**.

## Corregido en esta auditoría

1. **Login:** cuando el usuario no existía, la respuesta era más rápida y permitía adivinar qué usuarios existen.
   Ahora tarda lo mismo y el mensaje es igual.
2. **Contraseñas de 8 caracteres como mínimo** también al crear tiendas o cambiar claves desde el super administrador (antes 4).
3. **Cabeceras de seguridad** en todas las páginas: CSP (solo se carga código del propio sitio), HSTS (siempre HTTPS),
   Permissions-Policy (sin cámara, micrófono ni ubicación) y Cross-Origin-Opener-Policy.
4. **Freno a abusos de la API:** máximo 240 envíos y 600 lecturas por minuto por conexión (responde 429).
5. **Dirección del sitio en la vista previa de WhatsApp:** ya no copia el dominio que manda cualquiera
   (opcional: `SITE_HOSTS=cataloko.net.pe,www.cataloko.net.pe` en `/etc/cataloko/cataloko.env`).
6. **Acciones del super administrador:** nombres internos de JavaScript (`sa_constructor`…) ya no pueden ejecutarse.
7. **Nginx (instalaciones nuevas):** las rutas `/assets` y `/uploads` perdían las cabeceras de seguridad.
8. **Fotos del servidor rechazadas por error:** el filtro de enlaces solo aceptaba `https://` y descartaba
   `/uploads/...`. Afectaba al **fondo de pantalla con imagen** y al **QR de pago**. Corregido con un filtro
   que acepta solo fotos propias o `https`, y rechaza `javascript:`, `data:` y rutas con `..`.
9. **GitHub:** Actions fijadas por commit (no por etiqueta), permisos de solo lectura y Dependabot semanal.

## Pendiente — requiere tus manos

| Prioridad | Qué | Dónde |
|---|---|---|
| **Alta** | Borrar la propiedad `EXPORT_TOKEN` (su valor apareció en una captura; con ella se pueden descargar los datos de Google, incluidas claves cifradas antiguas) | Apps Script → ⚙️ Configuración del proyecto → Propiedades de la secuencia de comandos |
| Media | Activar **Dependabot security updates** | GitHub → Settings → Code security |
| Media | Si una tienda tenía una clave corta o fácil, cambiarla desde el super administrador | Panel → Tiendas y usuarios → Cambiar clave |
| Baja | Borrar en GitHub los secretos viejos `SSH_HOST`, `SSH_USER`, `SSH_KEY`, `SSH_KNOWN_HOSTS` si existen | GitHub → Settings → Secrets and variables → Actions |

## Cómo repetir la auditoría

```bash
gitleaks git --log-opts="--all" --redact .     # secretos en todo el historial (nunca muestra el valor)
gitleaks dir . --redact                         # secretos en los archivos actuales
cd server && npm audit --omit=dev && cd ..      # librerías del servidor
npm audit                                       # herramientas de la web
cd server && npm test                           # incluye las pruebas de seguridad
```

Las falsas alarmas revisadas están en `.gitleaksignore` (o marcadas con `gitleaks:allow` en la línea).
