# Guía para asistentes de IA (Antigravity, Claude Code y otros)

Cataloko (cataloko.net.pe): plataforma gratuita de catálogos online para emprendedoras del Perú.
Cada tienda tiene su enlace (`cataloko.net.pe/nombre-tienda`), productos con fotos y precios,
y los pedidos llegan por WhatsApp. Responde siempre en **español sencillo**: la dueña no es programadora.

## Cómo se publica (léelo antes de tocar nada)

- Se trabaja **solo en la rama `migracion-oracle`**. **Nunca** hagas commit, push ni merge a `main`
  (es la web antigua y debe quedar intacta).
- Al hacer `git push` a `migracion-oracle`, el servidor de Oracle lo publica solo en ~2 minutos,
  pero **solo si pasan las pruebas** de GitHub Actions ("Pruebas del backend").
- **No te conectes por SSH al servidor ni edites archivos allí**: cada versión se instala desde GitHub
  y lo editado en el servidor se pierde. Todo cambio va por git.
- Antes de empezar: `git pull`. Otra IA (Claude Code web) trabaja en el mismo proyecto.
- Si `git pull` da conflicto, **no fuerces** (`--force`, `reset --hard`): detente y avisa a la dueña.

## Estructura

| Parte | Dónde |
|---|---|
| Página (una sola, sin framework) | `index.html` |
| Lógica de la página, panel de la tienda y del super administrador | `assets/app.js` |
| Plantillas de diseño de las tiendas (Principal, Textil, Arco, …) | `assets/plantillas.js` y `assets/plantillas.css` |
| Robot KOKO (registro de tiendas nuevas) | `assets/koko.js` |
| Estilos Tailwind (fuente) | `src/styles.css`, `tailwind.config.js` → se generan en `assets/app.css` |
| Servidor (Node 22, sin framework) | `server/src/server.js` (rutas), `acciones.js` (acciones de la API) |
| Base de datos (PostgreSQL) | cambios **solo** con un archivo nuevo en `server/migrations/NNN_nombre.sql` |
| Fotos | se guardan en WebP en `/uploads/<tienda>/` (`server/src/images.js`) |
| Google (robots, sitemap, datos estructurados) | `server/src/seo.js` |
| Pruebas del servidor | `server/test/api.test.js` |

Detalles: en `assets/plantillas.js` la plantilla "Textil" tiene id interno `atelier`; no cambies los
ids de las plantillas (las tiendas guardadas los usan).

## Comandos

- `npm install`: una vez, en la raíz.
- **`npm run build`**: obligatorio si tocaste `index.html`, `assets/`, `src/` o clases de Tailwind.
  Sube también los archivos que genera en `assets/` (GitHub lo verifica).
- Pruebas del servidor: necesitan PostgreSQL. Si no lo tienes en la PC, no pasa nada: corren solas en
  GitHub al hacer push. Si fallan, el servidor no publica y la web sigue como estaba.
- Si cambias el servidor, agrega o ajusta una prueba en `server/test/api.test.js`.

## Material creado por Antigravity (imágenes, ideas, borradores)

Todo lo que generes para que luego lo revise Claude va en **`material/<tema>/`**
(ejemplo: `material/orbita/`), nunca en `assets/`, `server/` ni otra carpeta.

- Dentro de cada tema, un `LEEME.md` que liste cada archivo: nombre, qué es y para qué sirve.
- Imágenes: WebP o PNG (PNG solo si lleva fondo transparente), máximo ~600 KB cada una,
  nombres en minúsculas, sin espacios ni tildes (`producto-1-caramelo.webp`).
- No modifiques ningún otro archivo del proyecto en ese commit.
- Commit en español: `Antigravity: <tema> — <qué agregaste>`, y push a `migracion-oracle`.

## Reglas

1. **Seguridad**: nunca escribas contraseñas, claves de API ni tokens en el código ni en los commits.
   Nunca pidas a la dueña que pegue claves en el chat. Los secretos viven en el servidor
   (`/etc/cataloko/cataloko.env`), no en el repositorio.
2. Todo texto que venga de una tienda (nombre, descripción, etc.) se muestra escapado (`esc()`):
   nunca lo pongas crudo en `innerHTML`.
3. No borres fotos, tiendas ni datos existentes: solo agrega o mueve.
4. Cuida el celular: revisa que todo se vea bien a 360–390 px de ancho, sin scroll horizontal.
5. Cambios pequeños y claros. Mensaje de commit en español que diga qué cambió y por qué.
6. Servicios de pago o que escalen solos: no. Presupuesto S/ 0; servidor ARM64 compartido con otras apps
   (no toques nada fuera de Cataloko).
7. **Sin textos que expliquen lo obvio** en las tiendas: no pongas etiquetas, pies de foto ni avisos que
   aclaren lo que ya se ve (“Video · 4 fotos”, “3 productos”, “10 productos · 4 categorías”, “Desliza”,
   “Elige aquí…”, “Pedidos por WhatsApp”). El diseño debe entenderse solo; usa iconos o nada.
8. **Fotos generadas con IA**: cada ingrediente debe verse real e inconfundible para alguien del Perú
   (ej.: cacao = granos de cacao o chocolate; nada de frutos raros que parezcan otra cosa). Si dudas, no lo pongas.
