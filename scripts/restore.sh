#!/bin/sh
# Replace the database and ./data/uploads from a backup made by scripts/backup.sh.
set -eu

cd "$(dirname "$0")/.."

src="${1:-}"
if [ -z "$src" ] || [ ! -f "$src/kaamboard.sql" ] || [ ! -d "$src/uploads" ]; then
  echo "Usage: scripts/restore.sh backups/TIMESTAMP" >&2
  exit 1
fi

if [ "${RESTORE_CONFIRM:-}" != "restore" ]; then
  printf "This replaces the database and ./data/uploads. Type restore to continue: "
  read -r answer
  if [ "$answer" != "restore" ]; then
    echo "Restore cancelled." >&2
    exit 1
  fi
fi

if ! docker compose ps --status running -q db | grep -q .; then
  echo "The database container is not running. Start it with: docker compose up -d db" >&2
  exit 1
fi

app_id="$(docker compose ps --status running -q app || true)"
if [ -n "$app_id" ]; then
  docker compose stop app
fi

docker compose exec -T db psql -U work -d postgres -v ON_ERROR_STOP=1 -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'kaamboard' AND pid <> pg_backend_pid();"
docker compose exec -T db dropdb -U work --if-exists kaamboard
docker compose exec -T db createdb -U work kaamboard
docker compose exec -T db psql -U work -d kaamboard -v ON_ERROR_STOP=1 < "$src/kaamboard.sql"

rm -rf ./data/uploads
mkdir -p ./data/uploads
cp -a "$src/uploads/." ./data/uploads/

if [ -n "$app_id" ]; then
  docker compose start app
fi

echo "Restored $src"
