#!/bin/sh
set -eu
cd /app

node --experimental-strip-types --eval 'import { assertRuntimeEnv } from "./src/lib/env.ts"; assertRuntimeEnv()'

upload_dir="${UPLOAD_DIR:-/app/data/uploads}"
touch "$upload_dir/.write-check"
rm "$upload_dir/.write-check"

npx prisma migrate deploy
exec npx next start --hostname 0.0.0.0 --port 3000
