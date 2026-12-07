#!/bin/sh
set -eu

upload_dir="${UPLOAD_DIR:-/app/data/uploads}"
mkdir -p "$upload_dir"
chown -R node:node "$upload_dir"

exec su node -s /bin/sh /app/docker/start.sh
