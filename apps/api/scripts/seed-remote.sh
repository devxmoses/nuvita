#!/usr/bin/env bash
# Re-seeds a hosted database (Neon) with the demo marketplace.
#
# The seed makes thousands of small queries. Against a hosted database each one
# is a network round trip, so running it there directly takes longer than its
# own transaction limit and rolls back. Instead this script:
#
#   1. seeds a throwaway database in the local Docker stack (seconds),
#   2. applies pending migrations to the target,
#   3. empties the target's tables and copies the seeded data across in ONE
#      transaction - if anything fails, the target is left exactly as it was,
#   4. drops the throwaway database.
#
# Usage (from the repo root):
#   npm run stack:up
#   npm run db:seed:remote -- --yes                  # target: DATABASE_URL in apps/api/.env
#   TARGET_DATABASE_URL=postgres://... npm run db:seed:remote -- --yes
#
# This DELETES all data in the target (users, orders, everything except the
# migration history). It refuses to run without --yes.
set -euo pipefail

cd "$(dirname "$0")/.."            # apps/api

CONTAINER="${SEED_CONTAINER:-nuvita-dev-db}"
TEMP_DB="nuvita_seed_tmp"
LOCAL_URL="postgresql://nuvita:nuvita@localhost:5432/${TEMP_DB}"

if [[ "${1:-}" != "--yes" ]]; then
    echo "This replaces ALL data in the target database with the demo marketplace."
    echo "Run again with --yes to proceed:  npm run db:seed:remote -- --yes"
    exit 1
fi

TARGET="${TARGET_DATABASE_URL:-}"
if [[ -z "$TARGET" && -f .env ]]; then
    TARGET="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
fi
if [[ -z "$TARGET" ]]; then
    echo "No target: set TARGET_DATABASE_URL or DATABASE_URL in apps/api/.env" >&2
    exit 1
fi
# never print the URL itself - it carries the password
TARGET_HOST="$(sed -E 's#^[a-z]+://[^@]*@([^/:?]+).*#\1#' <<<"$TARGET")"
if [[ "$TARGET" == *"/${TEMP_DB}"* ]]; then
    echo "The target cannot be the throwaway database." >&2
    exit 1
fi

if ! docker exec "$CONTAINER" pg_isready -q 2>/dev/null; then
    echo "The local database container ($CONTAINER) is not running. Start it with: npm run stack:up" >&2
    exit 1
fi

psql_local() { docker exec "$CONTAINER" psql -U nuvita -d nuvita -v ON_ERROR_STOP=1 -qtAc "$1"; }
cleanup() { psql_local "DROP DATABASE IF EXISTS ${TEMP_DB}" >/dev/null 2>&1 || true; docker exec "$CONTAINER" rm -f /tmp/seed-remote.sql >/dev/null 2>&1 || true; }
trap cleanup EXIT

echo "1/4  seeding a throwaway local database"
psql_local "DROP DATABASE IF EXISTS ${TEMP_DB}" >/dev/null
psql_local "CREATE DATABASE ${TEMP_DB}" >/dev/null
DATABASE_URL="$LOCAL_URL" npx prisma migrate deploy >/dev/null
DATABASE_URL="$LOCAL_URL" npx prisma db seed 2>&1 | grep -E "seeded|skipping" || true

echo "2/4  applying pending migrations to ${TARGET_HOST}"
# a hosted database that sleeps when idle (Neon) can refuse the first connection
for attempt in 1 2 3; do
    if DATABASE_URL="$TARGET" npx prisma migrate deploy >/dev/null 2>&1; then break; fi
    if [[ $attempt == 3 ]]; then echo "Could not reach ${TARGET_HOST}; nothing was changed there." >&2; exit 1; fi
    echo "     ${TARGET_HOST} is waking up, retrying..."; sleep 5
done

echo "3/4  copying the data into ${TARGET_HOST} (one transaction)"
TABLES="$(psql_local "SELECT string_agg(format('%I', tablename), ' ') FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'")"
DUMP_ARGS=()
for table in $TABLES; do
    # refresh tokens are sessions, not demo data
    [[ "$table" == "RefreshToken" ]] && continue
    DUMP_ARGS+=(-t "public.\"${table//\"/}\"")
done
TRUNCATE_LIST="$(psql_local "SELECT string_agg(format('public.%I', tablename), ', ') FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'")"

{
    echo "TRUNCATE ${TRUNCATE_LIST} RESTART IDENTITY CASCADE;"
    # pg_dump sets search_path for the whole session; through a connection
    # pooler (Neon's) that would leak to the next client, so make it local to
    # this transaction instead
    docker exec "$CONTAINER" pg_dump -U nuvita -d "$TEMP_DB" --data-only --no-owner --no-privileges "${DUMP_ARGS[@]}" 2>/dev/null \
        | sed -E "s/set_config\('search_path', '', false\)/set_config('search_path', '', true)/"
} > /tmp/seed-remote.sql.$$
docker cp /tmp/seed-remote.sql.$$ "$CONTAINER":/tmp/seed-remote.sql >/dev/null
rm -f /tmp/seed-remote.sql.$$
docker exec "$CONTAINER" psql "$TARGET" --single-transaction -v ON_ERROR_STOP=1 -q -f /tmp/seed-remote.sql >/dev/null

echo "4/4  done. ${TARGET_HOST} now holds:"
docker exec "$CONTAINER" psql "$TARGET" -tAc "
    SELECT '  markets   ' || count(*) FROM public.\"Market\" UNION ALL
    SELECT '  products  ' || count(*) FROM public.\"Product\" UNION ALL
    SELECT '  vendors   ' || count(*) FROM public.\"Vendor\" UNION ALL
    SELECT '  users     ' || count(*) FROM public.\"User\" UNION ALL
    SELECT '  orders    ' || count(*) FROM public.\"Order\" UNION ALL
    SELECT '  reviews   ' || count(*) FROM public.\"Review\""
echo "Demo logins use the password nuvita-demo. A running API keeps serving cached"
echo "catalogue pages for up to 5 minutes; restart it to see the new data at once."
