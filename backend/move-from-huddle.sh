#!/usr/bin/env bash
#
# Bring Huddle's accounts, spaces and uploads over to COVEN, on the same machine.
#
#   ./move-from-huddle.sh /path/to/Huddle
#
# Stop Huddle first. This only ever reads Huddle's folder: everything is copied,
# so going back is a matter of stopping COVEN and starting Huddle again.
#
#   1. Checks Huddle is stopped, and that COVEN has no data of its own to lose.
#   2. Copies the database, and keeps a second copy in ./backups.
#   3. Copies the settings, including the secret that keeps people signed in,
#      and adds COVEN's web address to the ones allowed to connect.
#   4. Brings the uploads across.
#
# Then ./start-server.sh runs COVEN at the address Huddle was using.

set -Eeuo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_URL="${APP_URL:-https://coven-pi.vercel.app}"

die() { printf '  ✗ %s\n' "$*" >&2; exit 1; }
ok()  { printf '  ✓ %s\n' "$*"; }

[[ $# -eq 1 ]] || die "Say where Huddle is: ./move-from-huddle.sh /path/to/Huddle"
OLD="$(cd "$1" 2>/dev/null && pwd)" || die "There is no folder at $1"
[[ -f "$OLD/server/.env" ]] && OLD="$OLD/server"
[[ -f "$OLD/.env" ]] || die "No .env in $OLD. Point this at Huddle's folder, or its server folder."
[[ "$OLD" != "$HERE" ]] || die "That is COVEN's own folder."

# Read one value without running the file: it holds secrets and arbitrary text.
value() {
  local line
  line="$(grep -E "^[[:space:]]*$1=" "$OLD/.env" | tail -n 1 || true)"
  line="${line#*=}"; line="${line%$'\r'}"
  line="${line%\"}"; line="${line#\"}"; line="${line%\'}"; line="${line#\'}"
  printf '%s' "$line"
}

# ── 1. nothing running, nothing to overwrite ─────────────────────────────────
PORT="$(value PORT)"; PORT="${PORT:-4000}"
if curl -fsS -m 4 "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
  die "Huddle is still running on port $PORT. Stop it with Ctrl+C in its terminal, then run this again."
fi
[[ ! -e "$HERE/.env" ]] || die "COVEN already has a .env. Move it away first if you want to start over."
[[ ! -e "$HERE/prisma/coven.db" ]] || die "COVEN already has a database at prisma/coven.db. Nothing was changed."
[[ -z "$(ls -A "$HERE/uploads" 2>/dev/null)" ]] || die "COVEN already has uploads. Nothing was changed."

[[ -n "$(value JWT_SECRET)" ]] || die "Huddle's .env has no JWT_SECRET."
url="$(value DATABASE_URL)"
[[ "$url" == file:* ]] || die "Huddle's DATABASE_URL is not a SQLite file."
db="${url#file:}"; db="${db%%\?*}"
[[ "$db" = /* ]] || db="$OLD/prisma/${db#./}"
[[ -s "$db" ]] || die "No database at $db"
[[ "$(head -c 15 "$db")" == "SQLite format 3" ]] || die "$db is not a SQLite database."
for extra in -journal -wal; do
  [[ ! -s "$db$extra" ]] || die "Huddle did not shut down cleanly ($(basename "$db$extra") is still there). Start it once, stop it with Ctrl+C, and run this again."
done
ok "Huddle is stopped, and its data is in $OLD"

# Anything half-copied goes away again if a later step fails. Only ever files
# this run made: the checks above refuse to start if any existed.
done_ok=0
undo() {
  [[ "$done_ok" == 1 ]] && return
  rm -f "$HERE/.env" "$HERE/prisma/coven.db"
  [[ -z "${made_uploads:-}" ]] || rm -rf "$HERE/uploads"
  printf '  ! Stopped part-way. COVEN was put back as it was, and Huddle was not touched.\n' >&2
}
trap undo EXIT

# ── 2. the database, twice ───────────────────────────────────────────────────
umask 077
mkdir -p "$HERE/backups"
keep="$HERE/backups/huddle-before-coven-$(date +%Y%m%d-%H%M%S).db"
cp "$db" "$keep"
cp "$db" "$HERE/prisma/coven.db"
cmp -s "$db" "$keep" && cmp -s "$db" "$HERE/prisma/coven.db" || die "The database copy does not match the original."
ok "Database copied ($(du -h "$db" | cut -f1 | tr -d ' ')), with a backup in backups/"

# ── 3. settings ──────────────────────────────────────────────────────────────
origins="$(value CLIENT_ORIGIN)"
case ",$origins," in *",$APP_URL,"*) ;; *) origins="${origins:+$origins,}$APP_URL" ;; esac

# Huddle's start script had its address built in, so it may not be in .env.
domain="$(value NGROK_DOMAIN)"
if [[ -z "$domain" && -f "$OLD/start-server.sh" ]]; then
  domain="$(sed -n 's/^NGROK_DOMAIN="${NGROK_DOMAIN:-\([^}]*\)}".*/\1/p' "$OLD/start-server.sh" | head -n 1)"
fi

{
  grep -vE '^[[:space:]]*(DATABASE_URL|CLIENT_ORIGIN|CROSS_SITE|NGROK_DOMAIN|APP_URL|HUDDLE_APP|JUDGE_DOCKER_IMAGE)=' "$OLD/.env" || true
  printf '\n# Set by move-from-huddle.sh\n'
  printf 'DATABASE_URL="file:./coven.db"\nCLIENT_ORIGIN="%s"\nCROSS_SITE=true\nNGROK_DOMAIN=%s\nAPP_URL=%s\n' "$origins" "$domain" "$APP_URL"
} > "$HERE/.env"
ok "Settings copied, and $APP_URL may connect"

# ── 4. uploads ───────────────────────────────────────────────────────────────
umask 022
if [[ -n "$(value UPLOAD_DIR)" ]]; then
  ok "Uploads stay where they are: $(value UPLOAD_DIR)"
elif [[ -n "$(ls -A "$OLD/uploads" 2>/dev/null)" ]]; then
  rmdir "$HERE/uploads" 2>/dev/null || true
  made_uploads=1
  # Hard links where the disk allows it: instant, no extra space, and deleting
  # one side leaves the other alone. A real copy everywhere else.
  cp -al "$OLD/uploads" "$HERE/uploads" 2>/dev/null || { rm -rf "$HERE/uploads"; cp -Rp "$OLD/uploads" "$HERE/uploads"; }
  ok "Uploads brought across ($(find "$HERE/uploads" -type f | wc -l | tr -d ' ') files)"
else
  ok "No uploads to bring across"
fi

done_ok=1
echo
if [[ -n "$domain" ]]; then
  echo "  Done. Start COVEN with:  ./start-server.sh"
  echo "  It will answer at https://$domain"
else
  echo "  Done. Put your ngrok address in .env as NGROK_DOMAIN, then run ./start-server.sh"
fi
echo "  To go back: stop COVEN and start Huddle. Its folder has not been changed."
