#!/bin/sh
set -eu

DB="${DATA_DIR:-/data}/crm.db"

if [ -n "${LITESTREAM_REPLICA_URL:-}" ]; then
  litestream restore -if-db-not-exists -if-replica-exists -o "$DB" "$LITESTREAM_REPLICA_URL"
  exec litestream replicate -exec "node dist/index.js" "$DB" "$LITESTREAM_REPLICA_URL"
fi

exec node dist/index.js
