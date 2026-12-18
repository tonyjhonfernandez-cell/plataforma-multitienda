#!/usr/bin/env bash
# Cataloko · respaldo diario de la base de datos (y semanal de las fotos).
# Lo ejecuta el temporizador cataloko-backup.timer como usuario cataloko.
set -euo pipefail
set -a; source /etc/cataloko/cataloko.env; set +a   # exporta las variables para node y pg_dump
DEST=/var/backups/cataloko
mkdir -p "$DEST/db" "$DEST/uploads"
HOY=$(date +%F)

pg_dump --format=custom --no-owner --file="$DEST/db/cataloko-$HOY.dump.tmp" "$DATABASE_URL"
mv "$DEST/db/cataloko-$HOY.dump.tmp" "$DEST/db/cataloko-$HOY.dump"
find "$DEST/db" -name 'cataloko-*.dump' -mtime +14 -delete          # se guardan 14 días

if [ "$(date +%u)" = "7" ] || [ -z "$(ls -A "$DEST/uploads" 2>/dev/null)" ]; then   # domingos (o si aún no hay ninguno)
  tar -czf "$DEST/uploads/uploads-$HOY.tar.gz.tmp" -C "$UPLOADS_DIR" --exclude=_eliminadas .
  mv "$DEST/uploads/uploads-$HOY.tar.gz.tmp" "$DEST/uploads/uploads-$HOY.tar.gz"
  find "$DEST/uploads" -name 'uploads-*.tar.gz' -mtime +29 -delete  # se guardan 4 semanas
fi
echo "Respaldo listo: $DEST/db/cataloko-$HOY.dump"
