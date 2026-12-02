#!/usr/bin/env bash
# Cataloko · crea (o cambia) la llave que usa GitHub para publicar en el servidor.
# Borra las llaves anteriores de GitHub Actions y crea una nueva.
#
#   sudo bash nueva-llave.sh
#
# ⚠️ La llave privada que muestra va SOLO al secreto SSH_KEY de GitHub. No la pegues en chats ni correos.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Ejecuta con sudo:  sudo bash $0"; exit 1; }
AUTH=/srv/cataloko/.ssh/authorized_keys
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

install -d -o cataloko -g cataloko -m 700 /srv/cataloko/.ssh
touch "$AUTH"
# Quita las llaves anteriores de GitHub Actions (las demás, si hubiera, se respetan)
grep -v 'github-actions-cataloko' "$AUTH" > "$TMP/auth" || true
ssh-keygen -q -t ed25519 -N '' -C "github-actions-cataloko" -f "$TMP/llave"
echo "restrict $(cat "$TMP/llave.pub")" >> "$TMP/auth"
install -o cataloko -g cataloko -m 600 "$TMP/auth" "$AUTH"
rm -rf /root/cataloko-deploy   # copias antiguas

clear || true
cat <<MSG
=====================================================================
 Llave nueva creada. Las anteriores ya NO sirven.

 1. Abre: https://github.com/tonyjhonfernandez-cell/plataforma-multitienda/settings/secrets/actions
 2. Edita (lápiz) o crea el secreto SSH_KEY y pega TODO el bloque de abajo,
    desde -----BEGIN hasta -----END (incluidas esas dos líneas).

 ⚠️  Pégalo SOLO en GitHub. No lo copies en chats, correos ni capturas.
     La llave no se guarda en el servidor: si la pierdes, ejecuta esto otra vez.
=====================================================================

$(cat "$TMP/llave")

=====================================================================
 Cuando la hayas guardado en GitHub, limpia la pantalla con:   clear
=====================================================================
MSG
