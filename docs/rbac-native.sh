#!/usr/bin/env bash
# Isolated Linux x86_64 regression only. Never run against a real DB.
set -euo pipefail
repo_root="$(cd "$(dirname "$0")/.." && pwd)"
export TEST_PG_PORT="${TEST_PG_PORT:-39998}"
export TEST_POSTGREST_PORT="${TEST_POSTGREST_PORT:-39997}"
case "$TEST_PG_PORT:$TEST_POSTGREST_PORT" in *[!0-9:]*) echo "Ports must be numeric"; exit 1;; esac
test "$TEST_PG_PORT" != "$TEST_POSTGREST_PORT"
work="$(mktemp -d)"
P="$work/node_modules/@embedded-postgres/linux-x64/native"
cleanup() {
  if [ -f "$work/data/postmaster.pid" ]; then
    LD_LIBRARY_PATH="$P/lib" "$P/bin/pg_ctl" -D "$work/data" -m fast -w stop || true
  fi
  rm -rf -- "$work"
}
trap cleanup EXIT
npm install --prefix "$work" --ignore-scripts --no-audit --no-fund @embedded-postgres/linux-x64@16.16.0-beta.19 pg@8.16.3
# The pinned package's hydration only recreates its relative library symlinks.
node "$P/../scripts/hydrate-symlinks.js"
cd "$work"
if [ -n "${POSTGREST_TARBALL:-}" ]; then
  cp -- "$POSTGREST_TARBALL" postgrest.tar.xz
else
  curl --fail --location --max-time 120 --output postgrest.tar.xz 'https://github.com/PostgREST/postgrest/releases/download/v18.0/postgrest-v18.0-linux-static-x86-64.tar.xz'
fi
echo '28729c0247706677e65ceeeea73f39601eddcd86006721593c888dc031e93776  postgrest.tar.xz' | sha256sum -c
tar -xJf postgrest.tar.xz postgrest
./postgrest --version
LD_LIBRARY_PATH="$P/lib" "$P/bin/initdb" -D "$work/data" --auth=trust --no-locale --username=fixture_admin > init.log
LD_LIBRARY_PATH="$P/lib" "$P/bin/pg_ctl" -D "$work/data" -l "$work/server.log" -o "-h 127.0.0.1 -p $TEST_PG_PORT -c unix_socket_directories=''" -w start
mkdir docs supabase
cp "$repo_root/supabase/schema.sql" supabase/
cp "$repo_root/docs/rbac-native-adapter.mjs" native-adapter.mjs
cp "$repo_root/docs/rbac-postgrest-smoke.mjs" postgrest-smoke.mjs
cp "$repo_root/docs/task-recording-candidate.sql" task-recording-candidate.sql
# Reuse exact original SQL and assertions, with only the DB adapter import changed.
sed "s|'@electric-sql/pglite'|'../native-adapter.mjs'|" "$repo_root/docs/rbac-prototype.mjs" > docs/rbac-prototype.mjs
node -e 'const {Client}=require("pg"); const c=new Client({host:"127.0.0.1",port:Number(process.env.TEST_PG_PORT),user:"fixture_admin",database:"postgres"}); c.connect().then(()=>c.query("select version()")).then(r=>console.log(r.rows)).then(()=>c.end())'
node docs/rbac-prototype.mjs
node postgrest-smoke.mjs
