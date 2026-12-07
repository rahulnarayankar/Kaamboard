#!/bin/sh
# Copy the database and uploaded files while the app is stopped, so the two match.
set -eu

cd "$(dirname "$0")/.."

if ! docker compose ps --status running -q db | grep -q .; then
  echo "The database container is not running. Start it with: docker compose up -d db" >&2
  exit 1
fi

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
dest="backups/$stamp"
mkdir -p "$dest/uploads"

app_id="$(docker compose ps --status running -q app || true)"
if [ -n "$app_id" ]; then
  docker compose stop app
fi

docker compose exec -T db pg_dump -U work -d kaamboard --no-owner --no-acl > "$dest/kaamboard.sql"

if [ -d ./data/uploads ]; then
  cp -a ./data/uploads/. "$dest/uploads/"
fi

if [ -n "$app_id" ]; then
  docker compose start app
fi

echo "Backup written to $dest"
