# Cataloko · Plataforma multi-tienda

Catálogos online con pedidos por WhatsApp. Cada tienda tiene su enlace propio: `cataloko.net.pe/<tienda>`.

| Parte | Dónde vive | Cómo se publica |
|---|---|---|
| Página web (tienda, intranet, super admin) | `index.html`, `assets/` | **Automático**: Cloudflare Pages publica cada cambio en `main` |
| Backend (API) | `apps-script/Code.gs` | **Manual** (ver abajo). Opcionalmente automático con GitHub Actions |
| Datos | Google Sheets “PROYECTO - CATALOKO” | Se editan desde la intranet |
| Imágenes | Google Drive (`Plataforma_Tiendas_Imagenes/<tienda>`) | Se suben desde la intranet |

**Regla de oro:** todo cambio se hace en este repositorio. Si tocas el código en el editor de Apps Script, copia el cambio también a `apps-script/Code.gs`.

## Estructura

```
index.html              Estructura de la página
assets/config.js        ⚙️ Configuración: URL de la API, marca, dominio, código de país
functions/api/tienda.js Caché en Cloudflare del catálogo de cada tienda
functions/api/vitrina.js Caché en Cloudflare de la vitrina de la portada (todas las tiendas activas)
lib/edge-cache.js       Lógica de caché compartida por las Functions
assets/app.js           Lógica del frontend
assets/plantillas.js    Plantillas de tienda (Neón, Vitrina Glass, Artesanal, Boutique, Mercado, Editorial) y favoritos
assets/plantillas.css   Estilos de las plantillas (el Clásico no los usa)
assets/glass.js         Componentes de vidrio propios (portada y detalle de Vitrina Glass)
assets/vendor/glass-ui.js Copia fija del repositorio glass-ui (se carga solo si la plantilla lo usa)
assets/app.css          Estilos compilados (generado, no editar)
assets/vendor/icons.js  Íconos usados (generado, no editar)
src/styles.css          Estilos fuente (Tailwind)
apps-script/            Backend de Google Apps Script
.github/workflows/      Publicación automática y verificaciones
```

## Hacer cambios

```bash
npm install
npm run build      # regenera assets/app.css y assets/vendor/icons.js
```

Si cambias clases de Tailwind en `index.html` o `assets/app.js`, ejecuta `npm run build` y sube también `assets/`. La verificación de GitHub avisa si se te olvidó.

Para probar en local: `npx serve .` y abre `http://localhost:3000/?tienda=guisela`.

## Actualizar el backend (manual, 1 minuto)

Solo hace falta cuando cambia `apps-script/Code.gs`:

1. Copia el contenido de `apps-script/Code.gs` desde GitHub.
2. En la hoja → **Extensiones → Apps Script**, reemplaza todo el código y guarda.
3. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.** La URL no cambia.

## (Opcional) Publicación automática del backend

El flujo `.github/workflows/apps-script.yml` queda apagado hasta que crees la variable `APPS_SCRIPT_ID`.

1. **Activa la API de Apps Script** en tu cuenta: https://script.google.com/home/usersettings → “API de Google Apps Script” → Activada.
2. **Obtén tus credenciales de clasp** (una sola vez, en tu computadora):
   ```bash
   npx @google/clasp@3.4.1 login
   ```
   Esto crea el archivo `~/.clasprc.json` (en Windows: `C:\Users\<tú>\.clasprc.json`).
3. En GitHub → *Settings → Secrets and variables → Actions*:
   - **Secret** `CLASPRC_JSON`: pega el contenido completo de `.clasprc.json`.
   - **Variable** `APPS_SCRIPT_ID`: en el editor de Apps Script (Extensiones → Apps Script desde la hoja) → ⚙️ Configuración del proyecto → “ID de la secuencia de comandos”.
   - **Variable** `APPS_SCRIPT_DEPLOYMENT_ID`: la parte `AKfycb…` de la `API_URL` en `assets/config.js`.
4. En GitHub → *Actions* → “Publicar Apps Script” → **Run workflow** para la primera publicación.

Desde ese momento, cada cambio en `apps-script/` que llegue a `main` se publica solo.

> `clasp push` reemplaza todos los archivos del proyecto de Apps Script por los de `apps-script/`. Si agregaste archivos en el editor de Apps Script, cópialos antes a esta carpeta.

## Plantillas

Cada tienda elige su plantilla en **Diseño** (se guarda en `Redes_JSON` → `plantilla`, `variante`, `logo`; no hace falta tocar la hoja ni el backend).
- Para probar una plantilla sin guardar: `/<tienda>?plantilla=neon` (también `&variante=verde`, `&logo=xl`, `&forma=circulo`).
- Para actualizar glass-ui: copia de nuevo `glass-ui.js` del repositorio a `assets/vendor/glass-ui.js` y anota la versión en la primera línea.

## Dominio

`cataloko.net.pe` (registrado en punto.pe) usa los DNS de Cloudflare. En Cloudflare → Workers & Pages → `plataforma-multitienda` → Custom domains, agrega `cataloko.net.pe` y `www.cataloko.net.pe`.

## Rendimiento

- Los visitantes leen el catálogo desde `/api/tienda` (Cloudflare Pages Function), que guarda una copia por tienda en el borde de Cloudflare. Apps Script recibe ~1 consulta por minuto por tienda aunque haya cientos de visitantes, y si falla se sirve la última copia.
- Al guardar desde la intranet se llama a `/api/tienda?fresh=1` para que todos vean el cambio al instante.
- Las fotos de Drive se piden al ancho necesario (`=w500` en la cuadrícula, `=w160` en miniaturas).
