#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")"
export TZ=Europe/Madrid

TSC="../node_modules/.bin/tsc"
TYPES="../node_modules/@types"

OUT=$(mktemp -d)
trap 'rm -rf "$OUT"' EXIT

"$TSC" \
    --strict \
    --skipLibCheck \
    --esModuleInterop \
    --target ES2022 \
    --module commonjs \
    --moduleResolution node \
    --types node \
    --typeRoots "$TYPES" \
    --outDir "$OUT" \
    src/algorithm/driverGreedy.ts

node "$OUT/algorithm/driverGreedy.js" "$@"