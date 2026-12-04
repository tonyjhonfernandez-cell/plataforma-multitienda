#!/usr/bin/env bash
# Cataloko · agrega un dominio y saca el certificado HTTPS gratis (Let's Encrypt). Se renueva solo.
#
#   sudo bash /srv/cataloko/current/deploy/https.sh cataloko.net.pe www.cataloko.net.pe
#   (sin dominio propio:)  sudo bash /srv/cataloko/current/deploy/https.sh cataloko.163-176-205-207.sslip.io
#
# Antes: cada dominio debe apuntar a la IP del servidor (registro A). Compruébalo con:  getent hosts cataloko.net.pe
# Opcional: EMAIL=tu@correo.com para recibir avisos de Let's Encrypt.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Ejecuta con sudo:  sudo bash $0 dominio1 [dominio2 ...]"; exit 1; }
[ $# -ge 1 ] || { echo "Uso: sudo bash $0 cataloko.net.pe www.cataloko.net.pe"; exit 1; }
SITIO=/etc/nginx/sites-available/cataloko
IP_PUBLICA="${IP_PUBLICA:-163.176.205.207}"
es_ip() { [[ "$1" =~ ^[0-9.]+$ ]]; }

# 1) Los dominios nuevos deben apuntar a este servidor
for d in "$@"; do
  RES=$(getent ahostsv4 "$d" | awk '{print $1; exit}' || true)
  if [ "$RES" != "$IP_PUBLICA" ]; then
    echo "✗ $d apunta a '${RES:-nada}', no a $IP_PUBLICA. Revisa el registro A en tu proveedor de dominio y espera unos minutos."
    exit 1
  fi
done

# 2) Nombres que atiende el sitio: los que ya tenía + los nuevos (sin repetir)
ACTUALES=$(grep -E '^\s*server_name' "$SITIO" | head -1 | sed -E 's/^\s*server_name\s+//; s/;.*//')
TODOS=$(printf '%s\n' $ACTUALES "$@" | awk 'NF && !v[$0]++' | tr '\n' ' ' | sed 's/ $//')
sed -i -E "s/^(\s*)server_name .*;/\1server_name ${TODOS};/" "$SITIO"
nginx -t && systemctl reload nginx

# 3) Un solo certificado para todos los nombres (las IP no llevan certificado)
# Si hay un dominio propio, el nombre de prueba *.sslip.io no entra al certificado (si sslip.io falla, no frena al dominio real)
PROPIO=0
for d in $TODOS; do es_ip "$d" || [[ "$d" == *.sslip.io ]] || PROPIO=1; done
ARGS=()
for d in $TODOS; do
  es_ip "$d" && continue
  [ "$PROPIO" = 1 ] && [[ "$d" == *.sslip.io ]] && continue
  ARGS+=(-d "$d")
done
if [ -n "${EMAIL:-}" ]; then CORREO=(-m "$EMAIL"); else CORREO=(--register-unsafely-without-email); fi
certbot --nginx --cert-name cataloko "${ARGS[@]}" "${CORREO[@]}" --agree-tos --redirect --expand --non-interactive
nginx -t && systemctl reload nginx
echo "✓ Listo: https://$1  (se renueva solo; para revisar: sudo certbot renew --dry-run)"
