# Pasar Cataloko a tu servidor Oracle — pasos a mano

Todo lo que se podía hacer desde el código ya está hecho. Estos son los únicos pasos que necesitan tus manos.
La web actual (Cloudflare + Google) **sigue funcionando** hasta el paso 7.

> **Consejo para Cloud Shell:** copia **un comando a la vez**. Si al pegar aparecen caracteres raros, borra la línea
> (`Ctrl + U`) y vuelve a pegar. Todos los comandos son cortos a propósito.

---

## Paso 1 · Entrar al servidor

En Oracle Cloud abre **Cloud Shell** y escribe:

```bash
ssh ubuntu@163.176.205.207
```

## Paso 2 · Instalar todo (una sola vez, ~5 minutos)

Descarga el instalador:

```bash
curl -fsSLO https://raw.githubusercontent.com/tonyjhonfernandez-cell/plataforma-multitienda/migracion-oracle/deploy/setup-servidor.sh
```

Ejecútalo:

```bash
sudo bash setup-servidor.sh
```

Instala Nginx, PostgreSQL, Node.js 22, el servicio `cataloko`, el respaldo diario y abre los puertos 80/443.
**No toca otras apps** del servidor: Cataloko tiene su propio usuario, base de datos, puerto interno (3101) y sitio de Nginx.

Al terminar muestra un resumen con 3 de los 4 secretos para GitHub (no muestra la llave privada).

> Si te dice que el puerto 3101 está ocupado por otra app: `sudo PUERTO=3102 bash setup-servidor.sh`

## Paso 3 · Conectar GitHub con el servidor (despliegue automático)

1. Abre https://github.com/tonyjhonfernandez-cell/plataforma-multitienda/settings/secrets/actions
2. Pulsa **New repository secret** y crea estos 3 con lo que mostró el instalador:

| Nombre | Valor |
|---|---|
| `SSH_HOST` | `163.176.205.207` |
| `SSH_USER` | `cataloko` |
| `SSH_KNOWN_HOSTS` | la línea que empieza con `163.176.205.207 ssh-ed25519 …` |

3. Crea la llave para GitHub (en el servidor):

```bash
sudo cataloko-nueva-llave
```

Copia el bloque desde `-----BEGIN OPENSSH PRIVATE KEY-----` hasta `-----END OPENSSH PRIVATE KEY-----` y pégalo
**solo** en un secreto nuevo llamado `SSH_KEY`. **No lo pegues en chats, correos ni capturas.** La llave no queda
guardada en el servidor; si se pierde o se expone, ejecuta el comando otra vez (la anterior deja de servir).
Luego limpia la pantalla con `clear`.

4. Prueba: en GitHub ve a **Actions → Publicar en el servidor → Run workflow**, elige la rama `migracion-oracle` y pulsa **Run workflow**. Debe terminar en verde.

Desde ahora, cada cambio que Claude suba a la rama (y luego a `main`) se publica solo en el servidor.

> Esta llave **no es tu `id_rsa`**: es una llave nueva que solo sirve para entrar como el usuario `cataloko`,
> que no puede administrar el servidor (solo reiniciar su propio servicio).

## Paso 4 · Copiar los datos de Google (tiendas, productos, usuarios y fotos)

**4.1 · Actualiza el Apps Script** (una vez):

1. Abre https://github.com/tonyjhonfernandez-cell/plataforma-multitienda/blob/migracion-oracle/apps-script/Code.gs y copia todo (botón **Copy raw file**).
2. En tu hoja de Google → **Extensiones → Apps Script** → reemplaza todo el código y guarda.
3. **⚙️ Configuración del proyecto → Propiedades de la secuencia de comandos → Agregar propiedad**:
   - Propiedad: `EXPORT_TOKEN`
   - Valor: una clave larga que inventes (por ejemplo 30 letras y números). Anótala.
4. **Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar.** (La dirección no cambia.)

**4.2 · En el servidor** (Cloud Shell, conectado como en el paso 1):

```bash
sudo bash /srv/cataloko/current/deploy/migrar-datos.sh
```

Pulsa **Enter** en la primera pregunta y pega tu `EXPORT_TOKEN` en la segunda. Copia todo y descarga cada foto de Drive al servidor.
Puedes repetirlo cuando quieras: no duplica nada.

> Las contraseñas se copian cifradas tal cual. Todos entran con su **misma clave de siempre**; al primer ingreso
> se vuelve a cifrar sola con argon2 (más segura).

## Paso 5 · Probar (sin dominio)

Abre en el celular o la computadora:

- http://cataloko.163-176-205-207.sslip.io
- http://163.176.205.207

Revisa: la portada, una tienda (por ejemplo `/sabores-artesanales-l-s`), entra al panel con tu usuario `admin`,
edita un producto, sube una foto y cambia una plantilla.

**HTTPS gratis sin dominio** (opcional, para probar con candado):

```bash
sudo bash /srv/cataloko/current/deploy/https.sh cataloko.163-176-205-207.sslip.io
```

> `sslip.io` es un nombre gratuito que siempre apunta a la IP que lleva escrita. Sirve para probar; para tus clientas
> usa tu dominio (paso 6).

## Paso 6 · Tu dominio cataloko.net.pe (sin Cloudflare)

En **punto.pe** (donde compraste el dominio):

1. En **Servidores de nombre (DNS)**, deja los servidores **de punto.pe** (los que venían por defecto) en lugar de
   `melina/reese.ns.cloudflare.com`. Si aún dice "Por activar" con los de Cloudflare, cancela ese cambio.
2. En **Zona DNS / Registros**, crea:

| Tipo | Nombre | Valor | TTL |
|---|---|---|---|
| A | `@` (o vacío) | `163.176.205.207` | 3600 |
| A | `www` | `163.176.205.207` | 3600 |

> Si punto.pe no te deja crear registros, usa el DNS gratuito de **Hurricane Electric** (https://dns.he.net):
> crea la zona `cataloko.net.pe`, agrega los dos registros A de arriba y en punto.pe pon como servidores de nombre
> `ns1.he.net`, `ns2.he.net`, `ns3.he.net`, `ns4.he.net` y `ns5.he.net`.

3. Espera a que el dominio apunte al servidor (minutos u horas; en `.pe` a veces hasta 24 h). Para revisar, en el servidor:

```bash
getent hosts cataloko.net.pe
```

Cuando muestre `163.176.205.207`, saca el certificado HTTPS (se renueva solo):

```bash
sudo bash /srv/cataloko/current/deploy/https.sh cataloko.net.pe www.cataloko.net.pe
```

## Paso 7 · Cambio final (cuando todo esté probado)

1. Avisa a las tiendas que no editen durante 10 minutos.
2. Copia los últimos cambios de Google: `sudo bash /srv/cataloko/current/deploy/migrar-datos.sh`
3. Dile a Claude **"haz el cambio final"**: une el PR a `main` y deja una redirección para que los enlaces antiguos
   `plataforma-multitienda.pages.dev/...` lleven a `cataloko.net.pe/...`.
4. Unos días después, cuando todo vaya bien: borra el proyecto de Cloudflare Pages y el sitio de Cloudflare,
   y en Apps Script borra la propiedad `EXPORT_TOKEN`. Guarda la hoja de Google como copia de respaldo.

---

## Comandos útiles

| Para… | Comando |
|---|---|
| Ver si está funcionando | `systemctl status cataloko` |
| Ver los últimos mensajes | `sudo journalctl -u cataloko -n 50` |
| Reiniciar la app | `sudo systemctl restart cataloko` |
| Hacer un respaldo ahora | `sudo systemctl start cataloko-backup` |
| Ver los respaldos | `sudo ls -lh /var/backups/cataloko/db` |
| Cambiar la clave del admin | `cd /srv/cataloko/current/server && sudo -u cataloko bash -c 'set -a; . /etc/cataloko/cataloko.env; node scripts/admin.js cambiar-clave admin'` |
| Volver a la versión anterior | `ls -dt /srv/cataloko/releases/*` y luego `sudo -u cataloko bash /srv/cataloko/releases/<anterior>/deploy/remote-deploy.sh /srv/cataloko/releases/<anterior>` |

**Restaurar un respaldo** (solo si algo se dañó):

```bash
sudo -u cataloko bash -c 'set -a; . /etc/cataloko/cataloko.env; pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" /var/backups/cataloko/db/cataloko-AAAA-MM-DD.dump'
```

## Dónde vive cada cosa en el servidor

| Qué | Dónde |
|---|---|
| Código (cada versión en su carpeta; `current` = la activa) | `/srv/cataloko/releases/…` y `/srv/cataloko/current` |
| Fotos de las tiendas | `/var/lib/cataloko/uploads/<tienda>/` |
| Base de datos | PostgreSQL, base `cataloko`, usuario `cataloko` (solo local) |
| Configuración y clave de la base | `/etc/cataloko/cataloko.env` |
| Respaldos (base 14 días, fotos 4 semanas) | `/var/backups/cataloko/` |
| Sitio de Nginx | `/etc/nginx/sites-available/cataloko` |
| Servicio | `cataloko.service` (puerto interno 3101, solo 127.0.0.1) |

> **Aviso de Oracle Always Free:** Oracle puede reclamar instancias gratuitas que pasan 7 días casi sin uso
> (CPU, red y memoria muy bajas). Con las visitas de las tiendas no debería pasar, pero revisa de vez en cuando
> tu correo de Oracle. Los respaldos están en el mismo disco: si quieres una copia fuera del servidor, descárgala
> de vez en cuando con `scp` desde tu computadora.
