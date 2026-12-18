#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-4817}"
NAME=simple-crm
VOLUME="${DATA_VOLUME:-simple-crm-data}"

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker build -t simple-crm app/
echo "simple-crm: http://localhost:${PORT}  (admin / admin)"
exec docker run --rm --name "$NAME" -p "${PORT}:4817" -v "${VOLUME}:/data" simple-crm
