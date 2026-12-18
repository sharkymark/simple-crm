#!/usr/bin/env bash
set -euo pipefail

# Local hot-reload dev: API on :4817 and web UI on :4818 (proxies /api).
# Data lives in ./data (gitignored). Ctrl+C stops both.

cd "$(dirname "$0")"
root="$PWD"

[[ -d app/server/node_modules ]] || (cd app/server && npm ci)
[[ -d app/web/node_modules ]] || (cd app/web && npm ci)

trap 'kill $(jobs -p) 2>/dev/null || true' INT TERM EXIT

(cd app/server && DATA_DIR="$root/data" PORT="${PORT:-4817}" exec npm run dev) &
(cd app/web && exec npm run dev) &

echo "UI  http://localhost:4818  (admin / admin)"
echo "API http://localhost:${PORT:-4817}"
wait
