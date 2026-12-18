#!/usr/bin/env bash
# Cataloko · se ejecuta EN EL SERVIDOR (usuario cataloko) en cada despliegue de GitHub Actions.
# Uso: bash remote-deploy.sh <carpeta-de-la-versión>
set -euo pipefail
REL="$1"
BASE=/srv/cataloko
cd "$REL"
set -a; source /etc/cataloko/cataloko.env; set +a   # exporta las variables para node y pg_dump

echo "→ Instalando dependencias del backend"
(cd server && npm ci --omit=dev --no-audit --no-fund --loglevel=error)

echo "→ Actualizando la base de datos"
(cd server && node scripts/migrate.js)

PREV=$(readlink -f "$BASE/current" 2>/dev/null || true)
ln -sfn "$REL" "$BASE/current.nuevo" && mv -Tf "$BASE/current.nuevo" "$BASE/current"

echo "→ Reiniciando el servicio"
sudo /usr/bin/systemctl restart cataloko
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
    echo "✓ Cataloko funcionando ($(basename "$REL"))"
    # Se guardan las 5 últimas versiones (para volver atrás si hace falta)
    ls -1dt "$BASE"/releases/*/ | tail -n +6 | xargs -r rm -rf
    exit 0
  fi
  sleep 1
done

echo "✗ La nueva versión no respondió. Volviendo a la anterior." >&2
if [ -n "$PREV" ] && [ -d "$PREV" ]; then
  ln -sfn "$PREV" "$BASE/current.nuevo" && mv -Tf "$BASE/current.nuevo" "$BASE/current"
  sudo /usr/bin/systemctl restart cataloko
fi
journalctl -u cataloko -n 40 --no-pager || true
exit 1
