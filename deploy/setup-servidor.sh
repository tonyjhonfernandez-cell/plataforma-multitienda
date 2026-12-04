#!/usr/bin/env bash
# =============================================================================
# Cataloko · instalación en el servidor (Ubuntu 24.04, ARM64 / Oracle Cloud)
# Se ejecuta UNA vez (repetirlo es seguro: no borra datos ni toca otras apps).
#
#   curl -fsSLO https://raw.githubusercontent.com/tonyjhonfernandez-cell/plataforma-multitienda/migracion-oracle/deploy/setup-servidor.sh
#   sudo bash setup-servidor.sh
#
# Después se actualiza SOLO: cada 2 minutos revisa GitHub y publica los cambios que pasaron las pruebas
# (sin llaves ni secretos: el repositorio es público).
#
# Pensado para un servidor con VARIAS apps: Cataloko usa su propio usuario de sistema,
# su propia base de datos, su propio puerto interno, su propio sitio de Nginx y sus carpetas.
# =============================================================================
set -euo pipefail

RAMA="${RAMA:-migracion-oracle}"
REPO="${REPO:-https://github.com/tonyjhonfernandez-cell/plataforma-multitienda.git}"
PUERTO="${PUERTO:-3101}"                       # puerto interno (solo 127.0.0.1)
IP_PUBLICA="${IP_PUBLICA:-163.176.205.207}"
IP_GUION="${IP_PUBLICA//./-}"
DOMINIOS="${DOMINIOS:-cataloko.${IP_GUION}.sslip.io ${IP_PUBLICA}}"

APP=cataloko
BASE=/srv/cataloko
DATA=/var/lib/cataloko
BACKUPS=/var/backups/cataloko
ETC=/etc/cataloko
ENV_FILE=$ETC/cataloko.env
LLAVE_DIR=/root/cataloko-deploy

paso() { printf '\n\033[1;34m▶ %s\033[0m\n' "$*"; }
ok() { printf '\033[1;32m  ✓ %s\033[0m\n' "$*"; }
falla() { printf '\033[1;31m✗ %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || falla "Ejecuta con sudo:  sudo bash setup-servidor.sh"
[ "$(uname -m)" = aarch64 ] || echo "Aviso: este servidor no es ARM64 ($(uname -m)); igual debería funcionar."
export DEBIAN_FRONTEND=noninteractive

# -----------------------------------------------------------------------------
paso "1/11 Paquetes del sistema (Nginx, PostgreSQL, Certbot, herramientas)"
echo iptables-persistent iptables-persistent/autosave_v4 boolean false | debconf-set-selections
echo iptables-persistent iptables-persistent/autosave_v6 boolean false | debconf-set-selections
apt-get update -qq
apt-get install -y -qq nginx postgresql postgresql-contrib certbot python3-certbot-nginx \
  rsync git curl ca-certificates openssl fail2ban iptables-persistent netfilter-persistent >/dev/null
systemctl enable --now postgresql nginx fail2ban >/dev/null 2>&1
ok "Paquetes instalados"

# -----------------------------------------------------------------------------
paso "2/11 Node.js 22 (si no hay uno igual o más nuevo)"
NODE_MAYOR=$(node -v 2>/dev/null | sed 's/^v\([0-9]*\).*/\1/' || echo 0)
if [ "${NODE_MAYOR:-0}" -lt 20 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
ok "Node $(node -v) · npm $(npm -v)"

# -----------------------------------------------------------------------------
paso "3/11 Usuario de sistema y carpetas de Cataloko"
if ! id -u "$APP" >/dev/null 2>&1; then
  useradd --system --create-home --home-dir "$BASE" --shell /bin/bash "$APP"
fi
usermod -aG systemd-journal "$APP"   # para ver sus propios registros
install -d -o "$APP" -g "$APP" -m 755 "$BASE" "$BASE/releases" "$DATA" "$DATA/uploads"
install -d -o "$APP" -g "$APP" -m 750 "$BACKUPS"
install -d -o root -g "$APP" -m 750 "$ETC"
ok "Usuario '$APP', código en $BASE, fotos en $DATA/uploads, respaldos en $BACKUPS"

# -----------------------------------------------------------------------------
paso "4/11 Base de datos PostgreSQL propia (base y usuario 'cataloko')"
if [ -f "$ENV_FILE" ] && grep -q '^DATABASE_URL=' "$ENV_FILE"; then
  DB_PASS=$(grep '^DATABASE_URL=' "$ENV_FILE" | sed -E 's#.*://[^:]+:([^@]+)@.*#\1#')
else
  DB_PASS=$(openssl rand -hex 24)
fi
if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$APP'" | grep -q 1; then
  sudo -u postgres psql -qc "ALTER ROLE $APP WITH LOGIN PASSWORD '$DB_PASS'"
else
  sudo -u postgres psql -qc "CREATE ROLE $APP WITH LOGIN PASSWORD '$DB_PASS'"
fi
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$APP'" | grep -q 1 || \
  sudo -u postgres createdb -O "$APP" "$APP"
sudo -u postgres psql -qc "REVOKE ALL ON DATABASE $APP FROM PUBLIC"
ok "Base de datos '$APP' lista (solo accesible desde el propio servidor)"

# -----------------------------------------------------------------------------
paso "5/11 Configuración ($ENV_FILE)"
if ss -ltn "sport = :$PUERTO" | grep -q LISTEN && ! systemctl is-active --quiet cataloko; then
  falla "El puerto $PUERTO ya lo usa otra app. Vuelve a ejecutar con otro:  sudo PUERTO=3102 bash setup-servidor.sh"
fi
cat > "$ENV_FILE" <<EOF
# Cataloko · configuración del servidor (no subir a GitHub)
NODE_ENV=production
HOST=127.0.0.1
PORT=$PUERTO
DATABASE_URL=postgres://$APP:$DB_PASS@127.0.0.1:5432/$APP
UPLOADS_DIR=$DATA/uploads
WEB_DIR=$BASE/current
SESSION_HOURS=12
MAX_UPLOAD_MB=12
# Rama de GitHub que se publica sola (cada 2 minutos se revisa si hay cambios)
DEPLOY_BRANCH=$RAMA
EOF
chown root:"$APP" "$ENV_FILE"; chmod 640 "$ENV_FILE"
ok "Puerto interno $PUERTO"

# -----------------------------------------------------------------------------
paso "6/11 Código (rama $RAMA)"
REL="$BASE/releases/inicial-$(date +%Y%m%d%H%M%S)"
sudo -H -u "$APP" git clone --quiet --depth 1 --branch "$RAMA" "$REPO" "$REL"
sudo -H -u "$APP" git -C "$REL" rev-parse HEAD > "$REL/.version"
rm -rf "$REL/.git"
ok "Descargado en $REL (versión $(cut -c1-7 "$REL/.version"))"

# -----------------------------------------------------------------------------
paso "7/11 Servicio systemd, respaldos diarios y permisos de despliegue"
install -m 644 "$REL/deploy/cataloko.service" /etc/systemd/system/cataloko.service
install -m 755 "$REL/deploy/backup.sh" /usr/local/sbin/cataloko-backup
cat > /etc/systemd/system/cataloko-backup.service <<'EOF'
[Unit]
Description=Cataloko - respaldo de la base de datos y fotos
After=postgresql.service

[Service]
Type=oneshot
User=cataloko
Group=cataloko
ExecStart=/usr/local/sbin/cataloko-backup
EOF
cat > /etc/systemd/system/cataloko-backup.timer <<'EOF'
[Unit]
Description=Cataloko - respaldo diario (03:30 hora de Perú)

[Timer]
OnCalendar=*-*-* 08:30:00 UTC
Persistent=true
RandomizedDelaySec=10m

[Install]
WantedBy=timers.target
EOF
# Actualización automática: cada 2 minutos revisa GitHub (sin llaves; el repositorio es público)
cat > /etc/systemd/system/cataloko-update.service <<'EOF'
[Unit]
Description=Cataloko - publicar cambios nuevos de GitHub
After=network-online.target
Wants=network-online.target

[Service]
Type=oneshot
User=cataloko
Group=cataloko
ExecStart=/bin/bash /srv/cataloko/current/deploy/auto-update.sh
EOF
cat > /etc/systemd/system/cataloko-update.timer <<'EOF'
[Unit]
Description=Cataloko - revisar cambios en GitHub cada 2 minutos

[Timer]
OnBootSec=2min
OnUnitActiveSec=2min

[Install]
WantedBy=timers.target
EOF
# El usuario cataloko solo puede reiniciar SU servicio (lo usa la actualización automática)
cat > /etc/sudoers.d/cataloko-deploy <<'EOF'
cataloko ALL=(root) NOPASSWD: /usr/bin/systemctl restart cataloko, /usr/bin/systemctl restart cataloko.service
EOF
chmod 440 /etc/sudoers.d/cataloko-deploy
visudo -cf /etc/sudoers.d/cataloko-deploy >/dev/null
systemctl daemon-reload
systemctl enable cataloko >/dev/null 2>&1
systemctl enable --now cataloko-backup.timer >/dev/null 2>&1
ok "Servicio 'cataloko' y respaldo diario activados"

# -----------------------------------------------------------------------------
paso "8/11 Nginx (sitio propio, sin tocar los de otras apps)"
install -m 644 "$REL/deploy/nginx-cataloko-proxy.conf" /etc/nginx/snippets/cataloko-proxy.conf
SITIO=/etc/nginx/sites-available/cataloko
if [ -f "$SITIO" ] && grep -q 'managed by Certbot' "$SITIO"; then
  ok "El sitio ya tiene HTTPS (Certbot); no se reemplaza. Para cambiar dominios usa deploy/https.sh"
else
  sed -e "s/__DOMINIOS__/$DOMINIOS/" -e "s/__PUERTO__/$PUERTO/" "$REL/deploy/nginx-cataloko.conf" > "$SITIO"
fi
ln -sfn "$SITIO" /etc/nginx/sites-enabled/cataloko
nginx -t >/dev/null 2>&1 || { nginx -t; falla "La configuración de Nginx tiene un error (no se aplicó)."; }
systemctl reload nginx
ok "Nginx atiende: $DOMINIOS"

# -----------------------------------------------------------------------------
paso "9/11 Firewall (abre 80 y 443; no cambia las demás reglas)"
# La regla debe quedar ANTES del REJECT de Oracle; si ya existía después (no sirve), se mueve.
for p in 80 443; do
  while iptables -C INPUT -p tcp -m state --state NEW --dport "$p" -j ACCEPT 2>/dev/null; do
    iptables -D INPUT -p tcp -m state --state NEW --dport "$p" -j ACCEPT
  done
  LINEA_REJECT=$(iptables -L INPUT --line-numbers -n | awk '$2=="REJECT"{print $1; exit}')
  if [ -n "$LINEA_REJECT" ]; then
    iptables -I INPUT "$LINEA_REJECT" -p tcp -m state --state NEW --dport "$p" -j ACCEPT
  else
    iptables -A INPUT -p tcp -m state --state NEW --dport "$p" -j ACCEPT
  fi
done
netfilter-persistent save >/dev/null 2>&1 || true
ok "Puertos 80 y 443 abiertos en iptables (Oracle ya los tiene abiertos en su red)"

# -----------------------------------------------------------------------------
paso "10/11 Limpieza de llaves de versiones anteriores"
# Ya no se usan llaves SSH para publicar: se borran las que crearon versiones anteriores del instalador
if [ -f "$BASE/.ssh/authorized_keys" ]; then
  grep -v 'github-actions-cataloko' "$BASE/.ssh/authorized_keys" > "$BASE/.ssh/authorized_keys.tmp" || true
  mv "$BASE/.ssh/authorized_keys.tmp" "$BASE/.ssh/authorized_keys"
  chown "$APP:$APP" "$BASE/.ssh/authorized_keys"; chmod 600 "$BASE/.ssh/authorized_keys"
fi
rm -rf "$LLAVE_DIR" /usr/local/sbin/cataloko-nueva-llave
ok "Sin llaves: el servidor se actualiza solo desde GitHub"

# -----------------------------------------------------------------------------
paso "11/11 Primera puesta en marcha"
chown -R "$APP:$APP" "$REL"
sudo -H -u "$APP" bash "$REL/deploy/remote-deploy.sh" "$REL"
systemctl enable --now cataloko-update.timer >/dev/null 2>&1
USUARIOS=$(sudo -u "$APP" psql "postgres://$APP:$DB_PASS@127.0.0.1:5432/$APP" -tAc "SELECT count(*) FROM usuarios" 2>/dev/null || echo 0)

# -----------------------------------------------------------------------------
cat <<EOF

=====================================================================
 ✅ Cataloko instalado
=====================================================================
 Pruébalo:  http://cataloko.${IP_GUION}.sslip.io
            http://${IP_PUBLICA}
 Usuarios en la base de datos: ${USUARIOS}  (0 = falta copiar los datos de Google: guía, paso 4)

 Actualización automática: cada 2 minutos revisa la rama '${RAMA}' en GitHub
 y publica los cambios que pasaron las pruebas. No hace falta ninguna llave.
=====================================================================
EOF
