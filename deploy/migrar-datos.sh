#!/usr/bin/env bash
# Cataloko · copia los datos de Google Sheets y las fotos de Drive al servidor.
# Se puede repetir (por ejemplo, justo antes del cambio final): no duplica nada.
#
#   sudo bash /srv/cataloko/current/deploy/migrar-datos.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Ejecuta con sudo:  sudo bash $0"; exit 1; }
URL_DEFECTO='https://script.google.com/macros/s/AKfycby5Vn06djaK1OnuJSK7YOD2wed-DbfgPLKGzgDk3JlnWAARdzjykADVuExbK205bwtm/exec'

echo "Dirección de tu Apps Script (Enter = la de siempre):"
read -r URL; URL="${URL:-$URL_DEFECTO}"
echo "Pega la clave EXPORT_TOKEN que pusiste en Apps Script (no se verá al escribir):"
read -rs TOKEN; echo
TOKEN=$(printf '%s' "$TOKEN" | tr -d '[:space:]')   # quita espacios y saltos invisibles del copiar/pegar
[ -n "$TOKEN" ] || { echo "Falta la clave (no se pegó nada). Pega con clic derecho → Pegar."; exit 1; }
echo "Clave recibida: ${#TOKEN} caracteres, empieza con '${TOKEN:0:4}' y termina con '${TOKEN: -4}'."

echo "Copiando datos y fotos… (puede tardar unos minutos)"
cd /srv/cataloko/current/server
sudo -H -u cataloko env EXPORT_URL="$URL" EXPORT_TOKEN="$TOKEN" bash -c 'set -a; source /etc/cataloko/cataloko.env; set +a; node scripts/migrar-desde-google.js'
echo "Listo. Abre tu tienda en el navegador para revisarla."
