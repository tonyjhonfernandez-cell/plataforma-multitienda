#!/usr/bin/env bash
# Cataloko · actualización automática SIN llaves ni secretos.
# Lo ejecuta cada 2 minutos el temporizador cataloko-update.timer (usuario cataloko).
#
# 1. Mira en GitHub el último cambio de la rama configurada (DEPLOY_BRANCH en /etc/cataloko/cataloko.env).
# 2. Si es nuevo y sus pruebas ("Pruebas del backend") salieron bien, lo descarga y lo publica
#    con deploy/remote-deploy.sh (que vuelve solo a la versión anterior si algo falla).
# El repositorio es público: no hace falta ninguna clave.
set -euo pipefail
set -a; source /etc/cataloko/cataloko.env; set +a

REPO_URL="${DEPLOY_REPO:-https://github.com/tonyjhonfernandez-cell/plataforma-multitienda.git}"
API="${DEPLOY_API:-https://api.github.com/repos/tonyjhonfernandez-cell/plataforma-multitienda}"
RAMA="${DEPLOY_BRANCH:-main}"
BASE=/srv/cataloko
ESTADO=/var/lib/cataloko/deploy
mkdir -p "$ESTADO"

exec 9>"$ESTADO/lock"
flock -n 9 || exit 0   # ya hay una actualización en curso

SHA=$(git ls-remote "$REPO_URL" "refs/heads/$RAMA" | awk '{print $1}')
[ -n "$SHA" ] || { echo "No se encontró la rama $RAMA en GitHub."; exit 0; }
ACTUAL=$(cat "$BASE/current/.version" 2>/dev/null || true)
[ "$SHA" = "$ACTUAL" ] && exit 0                                   # ya está publicada
[ "$SHA" = "$(cat "$ESTADO/fallida" 2>/dev/null || true)" ] && exit 0 # ya se intentó y falló

# ¿Pasaron las pruebas de ese cambio?
RES=$(curl -fsS -H 'Accept: application/vnd.github+json' "$API/commits/$SHA/check-runs?check_name=Pruebas%20del%20backend" || echo '{}')
ESTADO_PRUEBAS=$(printf '%s' "$RES" | python3 -c '
import sys, json
try:
    runs = json.load(sys.stdin).get("check_runs", [])
except Exception:
    runs = []
if not runs: print("esperando")
elif any(r.get("status") != "completed" for r in runs): print("esperando")
elif all(r.get("conclusion") == "success" for r in runs): print("ok")
else: print("fallo")')
case "$ESTADO_PRUEBAS" in
  esperando) exit 0 ;;   # se revisa otra vez en 2 minutos
  fallo) echo "Las pruebas del cambio ${SHA:0:7} fallaron en GitHub: no se publica."; echo "$SHA" > "$ESTADO/fallida"; exit 0 ;;
esac

echo "Publicando ${SHA:0:7} (rama $RAMA)…"
REL="$BASE/releases/$(date -u +%Y%m%d%H%M%S)-${SHA:0:7}"
git clone --quiet --depth 20 --branch "$RAMA" "$REPO_URL" "$REL"
git -C "$REL" checkout --quiet "$SHA"
rm -rf "$REL/.git"
echo "$SHA" > "$REL/.version"

if bash "$REL/deploy/remote-deploy.sh" "$REL"; then
  rm -f "$ESTADO/fallida"
else
  echo "$SHA" > "$ESTADO/fallida"
  rm -rf "$REL"
  exit 1
fi
