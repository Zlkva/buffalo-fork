#!/usr/bin/env bash
# One-time Cloudflare setup for buffalo. Safe to re-run: existing resources are left alone.
#   ./scripts/setup.sh            (after `npx wrangler login`)
# LOCATION: where the D1 database and R2 bucket live. Most viewers of the archive are likely in
# North America, so the default is eastern North America. Options: wnam enam weur eeur apac oc
set -euo pipefail
cd "$(dirname "$0")/.."
LOCATION="${LOCATION:-enam}"
W="npx wrangler"

# Creates a resource; "already exists" is fine, any other failure stops the script with its output.
create() {
  local what="$1"; shift
  echo "› $what"
  local out
  if out="$("$@" 2>&1)"; then echo "  created"; return; fi
  if echo "$out" | grep -qiE "already exists|already taken|already in use"; then echo "  already exists"; return; fi
  echo "$out" | grep -vE "^\s*$|Logs were written|⛅️|───" | sed 's/^/  /'
  if echo "$out" | grep -qiE "enable R2|10042"; then echo "  → Enable R2 once in the dashboard (R2 Object Storage), then re-run this script."; fi
  exit 1
}

create "R2 bucket buffalo-index" $W r2 bucket create buffalo-index --location "$LOCATION"
create "Queue buffalo-index" $W queues create buffalo-index

if grep -q REPLACE_WITH_D1_DATABASE_ID wrangler.toml; then
  echo "› D1 database buffalo"
  out="$($W d1 create buffalo --location "$LOCATION" 2>&1)" || { echo "$out"; exit 1; }
  id="$(echo "$out" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)"
  [ -n "$id" ] || { echo "$out"; echo "could not read the database id; paste it into wrangler.toml"; exit 1; }
  sed -i.bak "s/REPLACE_WITH_D1_DATABASE_ID/$id/" wrangler.toml && rm -f wrangler.toml.bak
  echo "  database_id = $id (written to wrangler.toml)"
else
  echo "› D1 database already configured in wrangler.toml"
fi

echo "› D1 migrations"
$W d1 migrations apply buffalo --remote

echo "› Secrets"
if ! $W secret list 2>/dev/null | grep -q ADMIN_PATH; then
  path="/_ops-$(openssl rand -hex 6)"
  echo "$path" | $W secret put ADMIN_PATH >/dev/null
  echo "  ADMIN_PATH = $path   ← save this; it's the admin panel URL"
fi
if ! $W secret list 2>/dev/null | grep -q ADMIN_PASSWORD; then
  echo "  Set the admin password:"
  $W secret put ADMIN_PASSWORD
fi
echo "Done. Deploy with: npx wrangler deploy"
