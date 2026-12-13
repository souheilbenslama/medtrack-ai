#!/usr/bin/env bash
# dev.sh — Local development startup for MedTrack AI
# Usage:
#   ./dev.sh              → start all services (Postgres + Redis via docker compose + API + Web + Mobile)
#   ./dev.sh --no-mobile  → skip the Expo mobile dev server
#   ./dev.sh --stop       → stop running dev services
#   ./dev.sh --reset-db   → tear down docker compose volumes and recreate from scratch
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_DIR="$APP_DIR/.logs"
PID_FILE="$APP_DIR/.dev.pids"

# ── Node / pnpm paths (nvm-installed) ───────────────────────────────────────
export NVM_DIR="$HOME/.nvm"
[[ -s "$NVM_DIR/nvm.sh" ]] && source "$NVM_DIR/nvm.sh"
export PATH="$HOME/.local/share/pnpm:$PATH"

# ── Postgres / Redis settings ────────────────────────────────────────────────
PG_PORT=5432
PG_USER="medtrack_user"
PG_DB="medtrack"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
info()    { echo -e "${BLUE}[INFO]${NC}  $*"; }
success() { echo -e "${GREEN}[OK]${NC}    $*"; }
warn()    { echo -e "${YELLOW}[WARN]${NC}  $*"; }
err()     { echo -e "${RED}[ERROR]${NC} $*" >&2; }

RESET_DB=false; STOP=false; START_MOBILE=true
for arg in "$@"; do
  case $arg in
    --reset-db)  RESET_DB=true ;;
    --stop)      STOP=true ;;
    --no-mobile) START_MOBILE=false ;;
  esac
done

# ─── STOP ───────────────────────────────────────────────────────────────────
# Kills tracked PIDs AND anything still bound to the API/web/expo ports.
# ts-node-dev, vite, and expo spawn child node processes that aren't in the
# PID file — without the port sweep they survive as zombies and block the
# next start with EADDRINUSE.
kill_port() {
  local port="$1"
  local pids
  pids=$(lsof -ti :"$port" 2>/dev/null)
  if [[ -n "$pids" ]]; then
    kill $pids 2>/dev/null || true
    sleep 1
    pids=$(lsof -ti :"$port" 2>/dev/null)
    [[ -n "$pids" ]] && kill -9 $pids 2>/dev/null || true
  fi
}

stop_services() {
  local had_pids=false
  if [[ -f "$PID_FILE" ]]; then
    had_pids=true
    info "Stopping dev services..."
    while IFS= read -r pid; do
      kill "$pid" 2>/dev/null || true
    done < "$PID_FILE"
    rm -f "$PID_FILE"
  fi

  # Always sweep dev ports — tracked PIDs don't cover ts-node-dev children
  # or vite/expo respawns.
  kill_port 3001
  kill_port 5000
  kill_port 8081

  if $had_pids; then
    success "Services stopped"
  else
    warn "No tracked services; swept ports 3001 / 5000 / 8081"
  fi
}

cleanup() { echo ""; info "Shutting down..."; stop_services; exit 0; }
trap cleanup INT TERM

if [[ "$STOP" == true ]]; then stop_services; exit 0; fi

# ─── INFRA (Postgres + Redis via docker compose) ─────────────────────────────
start_infra() {
  if [[ "$RESET_DB" == true ]]; then
    warn "Resetting infra (docker compose down -v)..."
    docker compose -f "$APP_DIR/docker-compose.yml" down -v 2>/dev/null || true
  fi

  info "Starting Postgres + Redis (docker compose)..."
  docker compose -f "$APP_DIR/docker-compose.yml" up -d postgres redis

  info "Waiting for Postgres to be ready..."
  local retries=30
  until docker compose -f "$APP_DIR/docker-compose.yml" exec -T postgres pg_isready -U "$PG_USER" -d "$PG_DB" &>/dev/null; do
    (( retries-- ))
    if (( retries == 0 )); then
      err "Postgres failed to start"
      docker compose -f "$APP_DIR/docker-compose.yml" logs postgres | tail -20
      exit 1
    fi
    sleep 1
  done
  success "Postgres ready on port $PG_PORT"
  success "Redis ready on port 6379"
}

# ─── START APP SERVICES ──────────────────────────────────────────────────────
start_services() {
  stop_services 2>/dev/null || true
  mkdir -p "$LOG_DIR"
  cd "$APP_DIR"
  set -a; source "$APP_DIR/.env"; set +a
  local api_port="${PORT:-3001}"

  info "Starting API  (NestJS) → http://localhost:${api_port}"
  pnpm --filter @medtrack/api dev > "$LOG_DIR/api.log" 2>&1 &
  local api_pid=$!; echo $api_pid >> "$PID_FILE"

  info "Starting Web  (Vite)   → http://localhost:5000"
  pnpm --filter @medtrack/web dev > "$LOG_DIR/web.log" 2>&1 &
  local web_pid=$!; echo $web_pid >> "$PID_FILE"

  local mobile_pid=""
  if [[ "$START_MOBILE" == true ]]; then
    info "Starting Mobile (Expo)  → http://localhost:8081  (QR code in new terminal)"
    # Expo needs a real TTY to render the QR code — open it in a dedicated terminal window.
    # The terminal process PID is tracked so --stop can kill the window too.
    if command -v gnome-terminal &>/dev/null && [[ -n "${DISPLAY:-}" ]]; then
      gnome-terminal --title "MedTrack Mobile (Expo)" -- \
        bash -c "cd '$APP_DIR' && source '$NVM_DIR/nvm.sh' 2>/dev/null; export PATH='$HOME/.local/share/pnpm:$PATH'; pnpm --filter @medtrack/mobile start; exec bash" &
      mobile_pid=$!
    else
      # Fallback: run in background and redirect — no QR but still functional
      warn "No graphical terminal found — running Expo in background (no QR; open http://localhost:8081 in browser)"
      pnpm --filter @medtrack/mobile start > "$LOG_DIR/mobile.log" 2>&1 &
      mobile_pid=$!
    fi
    echo $mobile_pid >> "$PID_FILE"
  fi

  # Wait up to 90s for both to come up
  info "Waiting for services to be ready..."
  local timeout=90 elapsed=0 api_up=false web_up=false
  while (( elapsed < timeout )); do
    kill -0 "$api_pid" 2>/dev/null || { err "API process died. Logs:"; tail -20 "$LOG_DIR/api.log"; exit 1; }
    kill -0 "$web_pid" 2>/dev/null || { err "Web process died. Logs:"; tail -20 "$LOG_DIR/web.log"; exit 1; }
    # Mobile runs in its own terminal window — don't health-check its PID here
    curl -sf "http://localhost:${api_port}/api/docs-json" &>/dev/null && api_up=true || true
    curl -sf "http://localhost:5000" &>/dev/null && web_up=true || true
    $api_up && $web_up && break
    sleep 2; (( elapsed += 2 )); printf "."
  done
  echo ""

  echo ""
  echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "${GREEN}  MedTrack AI — dev services running${NC}"
  echo -e "${GREEN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  echo -e "  Web      →  ${BLUE}http://localhost:5000${NC}"
  echo -e "  API      →  ${BLUE}http://localhost:${api_port}${NC}"
  echo -e "  Swagger  →  ${BLUE}http://localhost:${api_port}/api/docs${NC}"
  if [[ "$START_MOBILE" == true ]]; then
    echo -e "  Mobile   →  ${BLUE}http://localhost:8081${NC}  (scan QR in mobile.log with Expo Go)"
  fi
  echo -e "  Postgres →  docker compose (postgres:16-alpine + redis:7-alpine)  localhost:${PG_PORT} / 6379  (db: ${PG_DB})"
  echo -e "  Logs     →  ${LOG_DIR}/"
  echo -e "${YELLOW}  Ctrl+C to stop all services${NC}"
  echo ""

  # Stream API + web logs to terminal (mobile has its own window)
  local log_files=("$LOG_DIR/api.log" "$LOG_DIR/web.log")
  tail -f "${log_files[@]}" &
  echo $! >> "$PID_FILE"
  wait
}

# ─── MAIN ────────────────────────────────────────────────────────────────────
echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}  MedTrack AI — Local Dev Startup${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Sanity checks
command -v node   &>/dev/null || { err "node not found — source nvm or check PATH"; exit 1; }
command -v pnpm   &>/dev/null || { err "pnpm not found"; exit 1; }
command -v docker &>/dev/null || { err "docker not found"; exit 1; }
[[ -f "$APP_DIR/.env" ]]      || { err ".env not found — copy .env.example and fill in values"; exit 1; }

start_infra
start_services
