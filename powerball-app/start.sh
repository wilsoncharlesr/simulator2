#!/usr/bin/env bash
#
# Powerball Simulator launcher.
#
#   ./start.sh            # frontend (+ backend if server/.env exists)
#   ./start.sh --no-server  # frontend only
#   ./start.sh --build      # production build, then preview the built app
#
# The frontend (Vite) always starts. The Express + PostgreSQL backend starts
# only when server/.env is present, since it needs a database to connect to.
# Ctrl+C shuts both down cleanly.

set -euo pipefail

# Resolve the directory this script lives in, so it works from anywhere.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

NO_SERVER=0
BUILD=0
for arg in "$@"; do
  case "$arg" in
    --no-server) NO_SERVER=1 ;;
    --build)     BUILD=1 ;;
    -h|--help)
      # Print the leading comment block (skip the shebang, stop at first blank/code line).
      awk 'NR==1{next} /^#/{sub(/^# ?/,""); print; next} {exit}' "$0"
      exit 0
      ;;
    *) echo "Unknown option: $arg" >&2; exit 1 ;;
  esac
done

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed or not on PATH." >&2
  exit 1
fi

# Install frontend deps if missing.
if [ ! -d node_modules ]; then
  echo "▶ Installing frontend dependencies..."
  npm install
fi

PIDS=()
cleanup() {
  echo ""
  echo "▶ Shutting down..."
  for pid in "${PIDS[@]:-}"; do
    kill "$pid" 2>/dev/null || true
  done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

# Start the backend if it is configured.
if [ "$NO_SERVER" -eq 0 ] && [ -f server/.env ]; then
  if [ ! -d server/node_modules ]; then
    echo "▶ Installing backend dependencies..."
    (cd server && npm install)
  fi
  echo "▶ Starting backend (Express + PostgreSQL) on :3001..."
  (cd server && npm run dev) &
  PIDS+=("$!")
else
  if [ "$NO_SERVER" -eq 0 ]; then
    echo "ℹ No server/.env found — starting frontend only."
    echo "  The 'All Draws' page needs the backend: cp server/.env.example server/.env,"
    echo "  point DATABASE_URL at your Postgres, then re-run ./start.sh."
  fi
fi

if [ "$BUILD" -eq 1 ]; then
  echo "▶ Building production bundle..."
  npm run build
  echo "▶ Serving the built app (Vite preview) on :4173..."
  npm run preview &
else
  echo "▶ Starting frontend (Vite) on :5173..."
  npm run dev &
fi
PIDS+=("$!")

wait
