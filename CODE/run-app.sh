#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export TZ="${TZ:-Europe/Madrid}"
COORDINATOR_PASSCODE="${COORDINATOR_PASSCODE:-COORD2026}"
BACKEND_OUT="/tmp/bitsxlamarato-backend-out"

NODE_MAJOR="$(node -p "process.versions.node.split('.')[0]")"
if [[ "$NODE_MAJOR" -lt 20 ]]; then
  echo "Aviso: Node.js $(node -v) detectado. Next.js 16 requiere Node.js >= 20.9.0." >&2
fi

if [[ ! -d "$ROOT_DIR/frontend/node_modules/lucide-react" ]] || [[ ! -x "$ROOT_DIR/frontend/node_modules/.bin/next" ]]; then
  echo "Instalando dependencias del frontend..."
  (cd "$ROOT_DIR/frontend" && npm install)
fi

if [[ -x "$ROOT_DIR/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$ROOT_DIR/node_modules/.bin/tsc"
elif [[ -x "$ROOT_DIR/frontend/node_modules/.bin/tsc" ]]; then
  TSC_BIN="$ROOT_DIR/frontend/node_modules/.bin/tsc"
else
  echo "Error: no se encontró tsc ni en $ROOT_DIR/node_modules/.bin ni en $ROOT_DIR/frontend/node_modules/.bin" >&2
  exit 1
fi

if [[ -d "$ROOT_DIR/node_modules/@types" ]]; then
  TYPE_ROOTS="$ROOT_DIR/node_modules/@types"
else
  TYPE_ROOTS="$ROOT_DIR/frontend/node_modules/@types"
fi

NEXT_BIN="$ROOT_DIR/frontend/node_modules/.bin/next"
if [[ ! -x "$NEXT_BIN" ]]; then
  echo "Error: no se encontró next en $NEXT_BIN" >&2
  exit 1
fi

find_free_port() {
  node -e '
    const net = require("node:net");
    let port = Number(process.argv[1]);
    const avoid = Number(process.argv[2] || 0);
    function checkNext() {
      if (port === avoid) {
        port += 1;
        return checkNext();
      }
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
  ' "$1" "${2:-0}"
}

BACKEND_PORT="$(find_free_port "${BACKEND_PORT:-3005}")"
FRONTEND_PORT="$(find_free_port "${FRONTEND_PORT:-3000}" "$BACKEND_PORT")"

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "Deteniendo servidores..."
  if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    pkill -TERM -P "$FRONTEND_PID" 2>/dev/null || true
    kill -TERM "$FRONTEND_PID" 2>/dev/null || true
  fi
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    pkill -TERM -P "$BACKEND_PID" 2>/dev/null || true
    kill -TERM "$BACKEND_PID" 2>/dev/null || true
  fi
  rm -rf "$BACKEND_OUT" /tmp/bitsxlamarato-frontend.log
}
trap cleanup EXIT INT TERM

echo "1/3 Compilando backend..."
rm -rf "$BACKEND_OUT"
"$TSC_BIN" \
  --strict \
  --strictPropertyInitialization false \
  --skipLibCheck \
  --esModuleInterop \
  --moduleResolution node \
  --types node \
  --typeRoots "$TYPE_ROOTS" \
  --target ES2022 \
  --module commonjs \
  --outDir "$BACKEND_OUT" \
  "$ROOT_DIR/backend/src/server.ts"

echo "2/3 Arrancando backend protegido en puerto $BACKEND_PORT..."
cd "$ROOT_DIR"
PORT="$BACKEND_PORT" COORDINATOR_PASSCODE="$COORDINATOR_PASSCODE" node "$BACKEND_OUT/server.js" &
BACKEND_PID=$!

node -e '
  const url = process.argv[1];
  const deadline = Date.now() + 10000;
  async function waitReady() {
    while (Date.now() < deadline) {
      try {
        const res = await fetch(url);
        if (res.ok) process.exit(0);
      } catch {}
      await new Promise((r) => setTimeout(r, 150));
    }
    process.exit(1);
  }
  waitReady();
' "http://127.0.0.1:$BACKEND_PORT/api/health"

echo "3/3 Arrancando frontend Next.js en puerto $FRONTEND_PORT..."
cd "$ROOT_DIR/frontend"
BACKEND_PORT="$BACKEND_PORT" "$NEXT_BIN" dev -p "$FRONTEND_PORT" > /tmp/bitsxlamarato-frontend.log 2>&1 &
FRONTEND_PID=$!

FRONTEND_URL="http://localhost:$FRONTEND_PORT"

if ! node -e '
  const url = process.argv[1];
  const deadline = Date.now() + 30000;
  async function waitReady() {
    while (Date.now() < deadline) {
      try {
        const res = await fetch(url);
        if (res.ok) process.exit(0);
      } catch {}
      await new Promise((r) => setTimeout(r, 300));
    }
    process.exit(1);
  }
  waitReady();
' "$FRONTEND_URL"; then
  echo "Error al iniciar el frontend Next.js. Log:" >&2
  cat /tmp/bitsxlamarato-frontend.log >&2 || true
  exit 1
fi

echo "-------------------------------------------------------"
echo "Web lista en:             $FRONTEND_URL"
echo "Panel Disponibilidad:     $FRONTEND_URL/disponibilitat"
echo "Backend API:              http://localhost:$BACKEND_PORT"
echo "Código Coordinador:       $COORDINATOR_PASSCODE"
echo "Pulsa Ctrl+C para detener ambos servidores."
echo "-------------------------------------------------------"

if [[ "${NO_OPEN:-0}" != "1" ]]; then
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$FRONTEND_URL" >/dev/null 2>&1 &
  elif command -v gio >/dev/null 2>&1; then
    gio open "$FRONTEND_URL" >/dev/null 2>&1 &
  elif command -v sensible-browser >/dev/null 2>&1; then
    sensible-browser "$FRONTEND_URL" >/dev/null 2>&1 &
  fi
fi

wait "$FRONTEND_PID"
