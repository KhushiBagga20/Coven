#!/usr/bin/env bash
#
# COVEN API — one command to run it around the clock on a Linux machine.
#
#   ./start-server.sh            start everything, keep it running until Ctrl+C
#   ./start-server.sh --no-tunnel   the API only, without ngrok
#
# What it does, in order, every time:
#
#   1. Checks the machine: Linux, a .env next to this file, curl, openssl.
#   2. Makes sure Node 22 is available. If the system has no suitable Node, it
#      downloads the official build into ./.runtime — no sudo, nothing installed
#      system-wide, nothing added to your shell profile.
#   3. Makes sure ngrok is available, the same way, and that it has your
#      authtoken. The first run asks for the token once; ngrok stores it in its
#      own config (~/.config/ngrok), not in this folder.
#   4. Installs the server's dependencies if they are missing or were built for
#      another machine. A node_modules folder copied over from a Mac contains
#      macOS binaries (Prisma's query engine among them) that cannot run here,
#      so this detects that and rebuilds rather than failing at the first query.
#   5. Backs up the database, applies the schema, builds the server, and
#      builds the code judge's Docker image if Docker is available.
#   6. Starts the API and the tunnel and watches both. Either one dying is
#      restarted after a short pause; the API is also health-checked, so a
#      process that is alive but stuck gets restarted too.
#   7. Asks the system not to suspend while it runs — including on closing the
#      lid — so a laptop can serve all day.
#
# Logs go to ./logs. Everything this script downloads goes to ./.runtime.
#
# With COLD_DIR set in .env, uploads, backups and old logs live on that drive
# instead of this one; see "storage" below.

set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

RUNTIME="$ROOT/.runtime"
export NPM_CONFIG_UPDATE_NOTIFIER=false NPM_CONFIG_FUND=false NPM_CONFIG_AUDIT=false
LOGS="$ROOT/logs"
BACKUPS="$ROOT/backups"
mkdir -p "$RUNTIME/bin" "$LOGS"
export PATH="$RUNTIME/shim:$RUNTIME/node/bin:$RUNTIME/bin:$PATH"

NO_TUNNEL=0
for arg in "$@"; do
  case "$arg" in
    --no-tunnel) NO_TUNNEL=1 ;;
    -h|--help) sed -n '2,/^$/p' "$0"; exit 0 ;;
    *) echo "Unknown option: $arg (try --help)"; exit 2 ;;
  esac
done

# ── output ───────────────────────────────────────────────────────────────────
if [[ -t 1 ]]; then B=$'\e[1m'; D=$'\e[2m'; R=$'\e[31m'; G=$'\e[32m'; Y=$'\e[33m'; N=$'\e[0m'; else B= D= R= G= Y= N=; fi
say()  { printf '%s\n' "${B}▸${N} $*"; }
ok()   { printf '%s\n' "  ${G}✓${N} $*"; }
warn() { printf '%s\n' "  ${Y}!${N} $*"; }
die()  { printf '%s\n' "  ${R}✗ $*${N}" >&2; exit 1; }
stamp() { date '+%Y-%m-%d %H:%M:%S'; }

# Read one value out of .env without executing the file — it holds secrets and
# arbitrary text, and sourcing it would run any of that as shell.
env_get() {
  local key="$1" line
  line="$(grep -E "^[[:space:]]*${key}=" .env 2>/dev/null | tail -n 1 || true)"
  line="${line#*=}"
  line="${line%\"}"; line="${line#\"}"
  line="${line%\'}"; line="${line#\'}"
  printf '%s' "$line"
}

# ── 0. stay awake ────────────────────────────────────────────────────────────
# Re-run ourselves under systemd-inhibit, which holds off sleep, idle suspend
# and the lid switch for exactly as long as this script runs. No sudo needed
# for a local user, and it lets go the moment the script stops.
if [[ -z "${COVEN_INHIBITED:-}" ]] && command -v systemd-inhibit >/dev/null 2>&1; then
  export COVEN_INHIBITED=1
  if systemd-inhibit --who="COVEN server" --why="Serving COVEN rooms" \
       --what="sleep:idle:handle-lid-switch" --mode=block true >/dev/null 2>&1; then
    exec systemd-inhibit --who="COVEN server" --why="Serving COVEN rooms" \
      --what="sleep:idle:handle-lid-switch" --mode=block "$0" "$@"
  fi
fi

echo
say "${B}COVEN API${N}  ${D}$(stamp)${N}"

# ── 1. preflight ─────────────────────────────────────────────────────────────
say "Checking this machine"
OS="$(uname -s)"
case "$(uname -m)" in
  x86_64|amd64) ARCH=x64; NGROK_ARCH=amd64 ;;
  aarch64|arm64) ARCH=arm64; NGROK_ARCH=arm64 ;;
  *) die "Unsupported CPU: $(uname -m)" ;;
esac
[[ "$OS" == "Linux" ]] && ok "Linux $(uname -r), $ARCH" || warn "This script is written for Linux; running on $OS ($ARCH) anyway"

[[ -f .env ]] || die ".env is missing. Copy it over from the Mac along with this folder — it holds the database path, the allowed origins and every API key."
ok ".env found"

for tool in curl tar; do
  command -v "$tool" >/dev/null 2>&1 || die "$tool is not installed. On Ubuntu/Debian: sudo apt install -y $tool"
done
if [[ "$OS" == "Linux" ]] && ! command -v openssl >/dev/null 2>&1; then
  die "openssl is not installed, and the database driver needs it. On Ubuntu/Debian: sudo apt install -y openssl"
fi
ok "curl, tar$([[ "$OS" == Linux ]] && echo ", openssl")"

# An exported PORT wins over .env, matching how the server itself reads it.
PORT="${PORT:-$(env_get PORT)}"; PORT="${PORT:-4000}"; export PORT

# Asked before anything is touched: what follows moves files, reinstalls and
# rebuilds, none of which may happen underneath a server that is still running.
health() { curl -fsS -m 4 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; }
if health; then
  die "Something is already answering on port $PORT. Stop it first (or change PORT in .env)."
fi

# ── 2. node ──────────────────────────────────────────────────────────────────
# process.loadEnvFile, which the server uses to read .env, arrived in 20.12.
node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  node -e 'const [a,b]=process.versions.node.split(".").map(Number); process.exit(a>20||(a===20&&b>=12)?0:1)' 2>/dev/null
}
say "Node.js"
if ! node_ok; then
  [[ "$OS" == "Linux" ]] || die "Node 20.12 or newer is required."
  warn "No suitable Node on this machine — fetching Node 22 into .runtime/node"
  base="https://nodejs.org/dist/latest-v22.x"
  file="$(curl -fsSL "$base/SHASUMS256.txt" | awk '{print $2}' | grep -E "^node-v22\.[0-9.]+-linux-${ARCH}\.tar\.xz$" | head -n 1)"
  [[ -n "$file" ]] || die "Could not find a Node 22 build for linux-$ARCH at $base"
  sum="$(curl -fsSL "$base/SHASUMS256.txt" | awk -v f="$file" '$2==f {print $1}')"
  curl -fSL --progress-bar "$base/$file" -o "$RUNTIME/$file"
  echo "$sum  $RUNTIME/$file" | sha256sum -c --quiet - || die "Node download failed its checksum"
  command -v xz >/dev/null 2>&1 || die "xz is needed to unpack Node. On Ubuntu/Debian: sudo apt install -y xz-utils"
  rm -rf "$RUNTIME/node"; mkdir -p "$RUNTIME/node"
  tar -xJf "$RUNTIME/$file" -C "$RUNTIME/node" --strip-components=1
  rm -f "$RUNTIME/$file"
  hash -r
  node_ok || die "Node was downloaded but does not run"
fi
# npm and npx ship as symlinks, and some filesystems (FAT/exFAT USB sticks,
# certain shared folders) turn a symlink into an empty file. Plain wrapper
# scripts work everywhere, so fall back to those if npm will not run.
if ! npm --version >/dev/null 2>&1; then
  cli="$(dirname "$(dirname "$(command -v node)")")/lib/node_modules/npm/bin"
  [[ -f "$cli/npm-cli.js" ]] || die "npm is missing from this Node install"
  mkdir -p "$RUNTIME/shim"
  printf '#!/bin/sh\nexec node "%s/npm-cli.js" "$@"\n' "$cli" > "$RUNTIME/shim/npm"
  printf '#!/bin/sh\nexec node "%s/npx-cli.js" "$@"\n' "$cli" > "$RUNTIME/shim/npx"
  chmod +x "$RUNTIME/shim/npm" "$RUNTIME/shim/npx"
  hash -r
fi
ok "node $(node --version), npm $(npm --version)"

# ── storage ──────────────────────────────────────────────────────────────────
# The system drive is for what has to be quick: the code, the database, caches
# and the log being written. What is large and rarely read — uploads, database
# backups, old logs — can live on a second, slower drive: set COLD_DIR in .env.
#
# ./uploads and ./backups become links to that drive, so every path that worked
# before still does. Files already here are copied over, compared byte for byte,
# and only then removed. If the drive is missing one day the server starts
# anyway, on plain local folders, and what was saved meanwhile is carried over
# once the drive is back.
COLD_DIR="$(env_get COLD_DIR)"; COLD_DIR="${COLD_DIR%/}"
COLD_READY=0

# The drive a path is on, or would be on once it is created.
drive_of() {
  local at="$1"
  while [[ ! -e "$at" && "$at" == */?* ]]; do at="${at%/*}"; done
  df -P "${at:-/}" 2>/dev/null | awk 'NR==2 {print $1}'
}

# Copy whatever $1 has that $2 lacks or has an older version of, and say no
# unless every file then matches.
carry_over() {
  local from="$1" to="$2" file target list="$RUNTIME/carry-over.list"
  find "$from" ! -type d -print0 >"$list" || return 1
  while IFS= read -r -d '' file; do
    target="$to/${file#"$from"/}"
    if [[ ! -e "$target" || "$file" -nt "$target" ]]; then
      # Under another name until it is whole, so a copy cut short by a full disk
      # is never taken for the newer version of the file next time.
      mkdir -p "$(dirname "$target")" || return 1
      if ! { cp -pP "$file" "$target.part" && mv -f "$target.part" "$target"; }; then rm -f "$target.part"; return 1; fi
    fi
    cmp -s "$file" "$target" || return 1
  done <"$list"
}

# Which films have been packaged, and what each upload is called, are single
# files that both sides may have written to, so they are combined rather than
# one copy replacing the other.
merge_lists() {
  local name
  for name in .published.json .uploads.json; do
    [[ -f "$1/$name" && -f "$2/$name" ]] || continue
    node -e '
      const fs = require("fs")
      const read = (file) => { try { return JSON.parse(fs.readFileSync(file, "utf8")) } catch { return {} } }
      const [here, there] = process.argv.slice(1)
      fs.writeFileSync(here, JSON.stringify({ ...read(there), ...read(here) }, null, 2))
    ' "$1/$name" "$2/$name" || return 1
  done
}

keep_cold() {
  local here="$ROOT/$1" there="$COLD_DIR/$1"
  # A move that was cut short between its last two steps.
  if [[ -d "$here.moving" ]]; then
    if [[ -e "$here" || -L "$here" ]]; then rm -rf "$here.moving"; else mv "$here.moving" "$here"; fi
  fi
  if ! mkdir -p "$there"; then warn "could not create $there — $1 stays on this drive"; return 0; fi
  if [[ -d "$here" && ! -L "$here" ]]; then
    if ! { merge_lists "$here" "$there" && carry_over "$here" "$there"; }; then
      warn "$1 did not copy to $COLD_DIR cleanly — left where it is, nothing removed"
      return 0
    fi
    mv "$here" "$here.moving"
    ln -s "$there" "$here"
    rm -rf "$here.moving"
  else
    ln -sfn "$there" "$here"
  fi
  ok "$1 is on $COLD_DIR ($(du -sh "$there" 2>/dev/null | cut -f1 | tr -d ' '))"
}

if [[ -n "$COLD_DIR" ]]; then
  say "Storage"
  if [[ "$COLD_DIR" != /* ]]; then
    warn "COLD_DIR must be a full path starting with / — ignoring it"
  elif [[ "$(drive_of "$COLD_DIR")" == "$(drive_of "$ROOT")" ]]; then
    # An unplugged drive leaves its empty mount point behind, on this drive.
    warn "$COLD_DIR is not on a separate drive right now (not mounted?) — using this drive"
  elif ! mkdir -p "$COLD_DIR/logs" 2>/dev/null || [[ ! -w "$COLD_DIR" ]]; then
    warn "$COLD_DIR cannot be written to — using this drive"
  else
    COLD_READY=1
    [[ -n "$(env_get UPLOAD_DIR)" ]] || keep_cold uploads
    keep_cold backups
  fi
fi
# A link whose drive is gone points at nothing, and nothing can be created
# through it. The folder it stood for comes back as an ordinary, empty one.
for name in uploads backups; do
  if [[ -L "$ROOT/$name" && ! -d "$ROOT/$name" ]]; then rm -f "$ROOT/$name"; fi
  mkdir -p "$ROOT/$name"
done

# Logs are appended to for as long as the server lives, so they are cut to size
# as they go: past 10 MB the contents are packed away and the file starts again.
LOG_MAX=$((10 * 1024 * 1024))
prune() { { ls -1t "$@" 2>/dev/null || true; } | tail -n +11 | while IFS= read -r old; do rm -f "$old"; done; }
rotate_logs() {
  local name file kept="$LOGS"
  if [[ "$COLD_READY" == 1 && -w "$COLD_DIR/logs" ]]; then kept="$COLD_DIR/logs"; fi
  for name in api ngrok; do
    file="$LOGS/$name.log"
    if [[ ! -f "$file" ]] || (( $(wc -c <"$file") <= LOG_MAX )); then continue; fi
    # Emptied in place, not renamed: the server is still writing to this file.
    if nice gzip -c "$file" >"$kept/$name-$(date +%Y%m%d-%H%M%S).log.gz" 2>/dev/null; then : >"$file"; fi
    prune "$kept/$name"-*.log.gz
  done
}
rotate_logs

# ── 3. ngrok ─────────────────────────────────────────────────────────────────
NGROK_DOMAIN="$(env_get NGROK_DOMAIN)"
if [[ "$NO_TUNNEL" == 0 ]]; then
  [[ -n "$NGROK_DOMAIN" ]] || die "Set NGROK_DOMAIN in .env to your own ngrok address, or run with --no-tunnel."
  say "ngrok"
  if ! command -v ngrok >/dev/null 2>&1; then
    [[ "$OS" == "Linux" ]] || die "ngrok is not installed"
    warn "ngrok not found — fetching it into .runtime/bin"
    curl -fSL --progress-bar "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-linux-${NGROK_ARCH}.tgz" -o "$RUNTIME/ngrok.tgz"
    tar -xzf "$RUNTIME/ngrok.tgz" -C "$RUNTIME/bin"
    rm -f "$RUNTIME/ngrok.tgz"
    hash -r
  fi
  ok "$(ngrok version 2>/dev/null | head -n 1)"

  # A token in .env (NGROK_AUTHTOKEN) wins; otherwise use whatever ngrok has
  # stored; otherwise ask once. The token is handed to ngrok's own config and
  # never written into this folder.
  token_env="${NGROK_AUTHTOKEN:-$(env_get NGROK_AUTHTOKEN)}"
  if [[ -n "$token_env" ]]; then
    ngrok config add-authtoken "$token_env" >/dev/null
    ok "authtoken taken from .env"
  elif ngrok config check >/dev/null 2>&1 && grep -qsE '^\s*authtoken:\s*\S' \
         "${XDG_CONFIG_HOME:-$HOME/.config}/ngrok/ngrok.yml" "$HOME/.ngrok2/ngrok.yml" "$HOME/Library/Application Support/ngrok/ngrok.yml"; then
    ok "authtoken already configured"
  elif [[ -t 0 ]]; then
    echo
    echo "    ngrok needs your authtoken once. Find it at:"
    echo "    https://dashboard.ngrok.com/get-started/your-authtoken"
    read -r -s -p "    Paste it here (input is hidden): " token; echo
    [[ -n "$token" ]] || die "No token entered"
    ngrok config add-authtoken "$token" >/dev/null || die "ngrok rejected that token"
    ok "authtoken saved to ngrok's config"
  else
    die "ngrok has no authtoken. Run this script once in a terminal so it can ask, or put NGROK_AUTHTOKEN=… in .env"
  fi
  ok "domain: $NGROK_DOMAIN"
fi

# ── 4. dependencies ──────────────────────────────────────────────────────────
# Stamped with the platform and Node they were built for. A folder copied from
# the Mac carries macOS binaries, which is the one thing guaranteed to break.
say "Dependencies"
# The lockfile is part of the stamp, so a pull that adds or updates a package
# reinstalls instead of starting with it missing.
lock_hash="$(sha256sum package-lock.json | cut -c1-12)"
want_stamp="$OS-$(uname -m)-node$(node -p 'process.versions.modules')-lock$lock_hash"
have_stamp="$(cat node_modules/.coven-platform 2>/dev/null || true)"
if [[ ! -d node_modules || "$have_stamp" != "$want_stamp" ]]; then
  [[ -d node_modules ]] && warn "packages changed or were built for another machine — reinstalling"
  npm ci --no-audit --no-fund --loglevel=error
  echo "$want_stamp" > node_modules/.coven-platform
fi
npx --no-install prisma generate >/dev/null 2>&1 || die "prisma generate failed — run: npx prisma generate"
ok "installed for $want_stamp"

# ── 5. database and build ────────────────────────────────────────────────────
say "Database"
db_url="$(env_get DATABASE_URL)"
if [[ "$db_url" == file:* ]]; then
  db_path="${db_url#file:}"; db_path="${db_path%%\?*}"
  [[ "$db_path" = /* ]] || db_path="$ROOT/prisma/${db_path#./}"
  if [[ -f "$db_path" ]]; then
    # Written by SQLite rather than copied: the newest changes can still be in
    # the -wal file beside the database, which a copy of the one file misses.
    backup="$BACKUPS/$(basename "$db_path" .db)-$(date +%Y%m%d-%H%M%S).db"
    BACKUP_FROM="$db_path" BACKUP_TO="$backup" node -e '
      const { PrismaClient } = require("@prisma/client")
      const { BACKUP_FROM, BACKUP_TO } = process.env
      const db = new PrismaClient({ datasourceUrl: `file:${BACKUP_FROM}` })
      db.$executeRaw`VACUUM INTO ${BACKUP_TO}`
        .then(() => db.$disconnect())
        .catch((cause) => { console.error(cause.message); process.exit(1) })
    ' 2>"$LOGS/backup.log" || die "The database could not be backed up (see logs/backup.log). Nothing was changed."
    # Keep the newest ten.
    prune "$BACKUPS"/*.db
    ok "backed up $(basename "$db_path") ($(du -h "$backup" | cut -f1 | tr -d ' '))"
  else
    warn "no database yet at $db_path — a new one will be created"
  fi
fi
# Never --accept-data-loss. If the schema would drop data this stops and says
# so, and the backup above is the way back; it does not get to decide that alone.
if ! npx --no-install prisma db push --skip-generate >"$LOGS/prisma.log" 2>&1; then
  tail -n 15 "$LOGS/prisma.log" >&2
  die "The database schema could not be applied (see logs/prisma.log). Nothing was changed."
fi
ok "schema up to date"

say "Build"
npm run --silent build >"$LOGS/build.log" 2>&1 || { tail -n 20 "$LOGS/build.log" >&2; die "TypeScript build failed (see logs/build.log)"; }
ok "dist/ built"

# ── the code judge ───────────────────────────────────────────────────────────
# Java, C++, C, Python and Node run on this machine in throwaway, locked-down
# containers built from ./judge — about a second a submission, against half a
# minute on the public judge. Optional: without Docker, the public judge is
# used as before. The image is rebuilt only when ./judge changes.
say "Code judge"
if command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; then
  judge_hash="$(cat judge/Dockerfile judge/run.py | sha256sum | cut -c1-12)"
  if [[ "$(docker image inspect coven-judge --format '{{ index .Config.Labels "coven.hash" }}' 2>/dev/null)" != "$judge_hash" ]]; then
    warn "building the judge image (first time takes a few minutes)"
    docker build -q -t coven-judge --label "coven.hash=$judge_hash" judge >"$LOGS/judge-build.log" 2>&1 \
      || { tail -n 15 "$LOGS/judge-build.log" >&2; warn "the judge image did not build (see logs/judge-build.log) — carrying on without the new one"; }
  fi
  # No reason to keep everybody out of their rooms: the last image that built
  # still works, and failing that there is the public judge.
  if docker image inspect "${JUDGE_DOCKER_IMAGE:-coven-judge}" >/dev/null 2>&1; then
    export JUDGE_DOCKER_IMAGE="${JUDGE_DOCKER_IMAGE:-coven-judge}"
    ok "local judge ready ($JUDGE_DOCKER_IMAGE)"
  else
    export JUDGE_DOCKER_IMAGE=""
    warn "no local judge — using the public one"
  fi
elif command -v docker >/dev/null 2>&1; then
  warn "Docker is installed but not usable by $(whoami) — add yourself to the docker group (sudo usermod -aG docker $(whoami)) and log in again. Using the public judge."
else
  warn "no Docker — Java and C++ use the public judge (slow). Install Docker to run them here."
fi

# ── 6. run and watch ─────────────────────────────────────────────────────────
API_PID=""; TUNNEL_PID=""; STOPPING=0

start_api() {
  echo "── $(stamp) starting API" >>"$LOGS/api.log"
  NODE_ENV=production node dist/server.js >>"$LOGS/api.log" 2>&1 &
  API_PID=$!
}
start_tunnel() {
  echo "── $(stamp) starting tunnel" >>"$LOGS/ngrok.log"
  ngrok http "$PORT" --url="$NGROK_DOMAIN" --log=stdout --log-format=logfmt >>"$LOGS/ngrok.log" 2>&1 &
  TUNNEL_PID=$!
}
stop_all() {
  STOPPING=1
  echo
  say "Stopping"
  [[ -n "$TUNNEL_PID" ]] && kill "$TUNNEL_PID" 2>/dev/null || true
  [[ -n "$API_PID" ]] && kill "$API_PID" 2>/dev/null || true
  wait 2>/dev/null || true
  ok "stopped cleanly at $(stamp)"
  exit 0
}
trap stop_all INT TERM

say "Starting"
start_api
for _ in $(seq 1 60); do health && break; sleep 0.5; done
health || { tail -n 25 "$LOGS/api.log" >&2; die "The API did not come up (see logs/api.log)"; }
ok "API on http://127.0.0.1:$PORT"

PUBLIC=""
if [[ "$NO_TUNNEL" == 0 ]]; then
  start_tunnel
  PUBLIC="https://$NGROK_DOMAIN"
  for _ in $(seq 1 40); do
    curl -fsS -m 5 -H 'ngrok-skip-browser-warning: 1' "$PUBLIC/api/health" >/dev/null 2>&1 && break
    kill -0 "$TUNNEL_PID" 2>/dev/null || break
    sleep 1
  done
  if curl -fsS -m 5 -H 'ngrok-skip-browser-warning: 1' "$PUBLIC/api/health" >/dev/null 2>&1; then
    ok "tunnel live at $PUBLIC"
  else
    if grep -q "ERR_NGROK_105\|ERR_NGROK_107\|authentication failed" "$LOGS/ngrok.log" 2>/dev/null; then
      warn "ngrok rejected the authtoken. Copy a fresh one from https://dashboard.ngrok.com/get-started/your-authtoken"
      warn "then run:  .runtime/bin/ngrok config add-authtoken <token>   (or ngrok config add-authtoken <token>)"
    elif grep -q "ERR_NGROK_334\|already online" "$LOGS/ngrok.log" 2>/dev/null; then
      warn "That domain is already in use — another ngrok (probably the Mac's) still has it. Stop that one; this will keep retrying."
    else
      warn "The tunnel did not come up yet — this will keep retrying (see logs/ngrok.log)"
    fi
  fi
fi

APP="$(env_get APP_URL)"
echo
echo "  ${B}Running.${N} Leave this terminal open; Ctrl+C stops everything."
[[ -n "$PUBLIC" && -n "$APP" ]] && echo "  Open the app with:  ${B}$APP/?api=$PUBLIC${N}"
echo "  Logs:               $LOGS/api.log, $LOGS/ngrok.log"
echo

# Watch both. A dead process restarts after a pause that grows if it keeps
# dying, so a broken config does not spin the CPU; the API is also restarted
# if it stops answering health checks while still alive.
api_backoff=2; tunnel_backoff=2; misses=0; ticks=0
while [[ "$STOPPING" == 0 ]]; do
  sleep 5 & wait $! || true

  # Every five minutes or so.
  ticks=$((ticks + 1)); if (( ticks % 60 == 0 )); then rotate_logs; fi

  if ! kill -0 "$API_PID" 2>/dev/null; then
    warn "$(stamp) API exited — restarting in ${api_backoff}s"
    sleep "$api_backoff"; api_backoff=$(( api_backoff < 60 ? api_backoff * 2 : 60 ))
    start_api; misses=0
    continue
  fi

  if health; then
    misses=0; api_backoff=2
  else
    misses=$((misses + 1))
    if (( misses >= 6 )); then
      warn "$(stamp) API stopped answering for 30s — restarting it"
      kill "$API_PID" 2>/dev/null || true; sleep 2; kill -9 "$API_PID" 2>/dev/null || true
      wait "$API_PID" 2>/dev/null || true
      start_api; misses=0
    fi
  fi

  if [[ "$NO_TUNNEL" == 0 ]] && ! kill -0 "$TUNNEL_PID" 2>/dev/null; then
    warn "$(stamp) tunnel exited — restarting in ${tunnel_backoff}s"
    sleep "$tunnel_backoff"; tunnel_backoff=$(( tunnel_backoff < 120 ? tunnel_backoff * 2 : 120 ))
    start_tunnel
  elif [[ "$NO_TUNNEL" == 0 ]]; then
    tunnel_backoff=2
  fi
done
