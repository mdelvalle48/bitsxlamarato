#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/../../.." && pwd)"
OUT_DIR="/tmp/disponibilitat-demo-out"
TSC_BIN="$ROOT_DIR/frontend/node_modules/.bin/tsc"

if [[ ! -x "$TSC_BIN" ]]; then
  echo "Error: no se encontró tsc en $TSC_BIN" >&2
  exit 1
fi

REQUESTED_PORT="${1:-${PORT:-3005}}"

PORT="$(node -e '
  const net = require("node:net");
  let port = Number(process.argv[1] || 3005);
  function checkNext() {
    const srv = net.createServer();
    srv.once("error", () => {
      port += 1;
      checkNext();
    });
    srv.once("listening", () => {
      srv.close(() => console.log(port));
    });
    srv.listen(port);
  }
  checkNext();
' "$REQUESTED_PORT")"

rm -rf "$OUT_DIR"
"$TSC_BIN" \
  --strict \
  --strictPropertyInitialization false \
  --esModuleInterop \
  --typeRoots "$ROOT_DIR/frontend/node_modules/@types" \
  --target ES2022 \
  --module commonjs \
  --outDir "$OUT_DIR" \
  "$ROOT_DIR/backend/src/disponibilitat/demoServer.ts"

SERVER_PID=""
cleanup() {
  if [[ -n "$SERVER_PID" ]] && kill -0 "$SERVER_PID" 2>/dev/null; then
    kill "$SERVER_PID" 2>/dev/null || true
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  rm -rf "$OUT_DIR"
}
trap cleanup EXIT INT TERM

cd "$ROOT_DIR"
PORT="$PORT" node "$OUT_DIR/disponibilitat/demoServer.js" &
SERVER_PID=$!

URL="http://localhost:$PORT"

# Esperar a que el servidor responda antes de abrir el navegador
node -e '
  const url = process.argv[1];
  const deadline = Date.now() + 5000;
  async function waitReady() {
    while (Date.now() < deadline) {
      try {
        const res = await fetch(url);
        if (res.ok) process.exit(0);
      } catch {}
      await new Promise((r) => setTimeout(r, 100));
    }
    process.exit(1);
  }
  waitReady();
' "$URL"

echo "Simulador listo en: $URL (pulsa Ctrl+C para detenerlo)"

if [[ "${NO_OPEN:-0}" != "1" ]]; then
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$URL" >/dev/null 2>&1 &
  elif command -v gio >/dev/null 2>&1; then
    gio open "$URL" >/dev/null 2>&1 &
  elif command -v sensible-browser >/dev/null 2>&1; then
    sensible-browser "$URL" >/dev/null 2>&1 &
  fi
fi

wait "$SERVER_PID"
