#!/usr/bin/env bash
# Throwaway local Postgres 16 cluster for the API's DB-backed tests (and a dev database).
#
#   apps/api/scripts/test-db.sh start   # idempotent: init if needed, start, create databases
#   apps/api/scripts/test-db.sh stop
#   apps/api/scripts/test-db.sh status
#   apps/api/scripts/test-db.sh destroy # stop and delete the data directory
#
# Then: TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5433/saveaahar_test npm test -w @saveaahar/api
#
# Settings (env): PGBIN (default /usr/lib/postgresql/16/bin), PGPORT (5433),
# PGDATA_DIR (/tmp/saveaahar-pg/data), DBS ("saveaahar_test saveaahar_dev").
# initdb refuses to run as root, so as root the cluster is owned by and run as the `postgres`
# OS user. Authentication is "trust" on 127.0.0.1 only: never use this cluster for real data.
set -euo pipefail

PGBIN="${PGBIN:-/usr/lib/postgresql/16/bin}"
PGPORT="${PGPORT:-5433}"
BASE_DIR="${PGBASE_DIR:-/tmp/saveaahar-pg}"
PGDATA_DIR="${PGDATA_DIR:-$BASE_DIR/data}"
SOCK_DIR="$BASE_DIR/sock"
LOG_FILE="$BASE_DIR/postgres.log"
DBS="${DBS:-saveaahar_test saveaahar_dev}"
PSQL="${PSQL:-$(command -v psql || echo /usr/bin/psql)}"

if [ "$(id -u)" = "0" ]; then
  RUN_AS="${PG_OS_USER:-postgres}"
  id "$RUN_AS" >/dev/null 2>&1 || { echo "running as root but OS user '$RUN_AS' does not exist (set PG_OS_USER)" >&2; exit 1; }
  as_pg() { runuser -u "$RUN_AS" -- "$@"; }
else
  RUN_AS="$(id -un)"
  as_pg() { "$@"; }
fi

is_running() { [ -f "$PGDATA_DIR/PG_VERSION" ] && as_pg "$PGBIN/pg_ctl" -D "$PGDATA_DIR" status >/dev/null 2>&1; }

start() {
  mkdir -p "$BASE_DIR" "$SOCK_DIR"
  [ "$(id -u)" = "0" ] && chown -R "$RUN_AS" "$BASE_DIR"
  if [ ! -f "$PGDATA_DIR/PG_VERSION" ]; then
    echo "initialising cluster in $PGDATA_DIR"
    as_pg "$PGBIN/initdb" -D "$PGDATA_DIR" -U postgres --auth=trust --encoding=UTF8 --locale=C.UTF-8 >/dev/null
  fi
  if is_running; then
    echo "postgres already running on port $PGPORT"
  else
    as_pg "$PGBIN/pg_ctl" -D "$PGDATA_DIR" -l "$LOG_FILE" -w -t 30 \
      -o "-p $PGPORT -k $SOCK_DIR -c listen_addresses=127.0.0.1 -c fsync=off -c synchronous_commit=off -c full_page_writes=off" start >/dev/null
    echo "postgres started on 127.0.0.1:$PGPORT"
  fi
  for db in $DBS; do
    if ! "$PSQL" -h 127.0.0.1 -p "$PGPORT" -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$db'" postgres | grep -q 1; then
      "$PSQL" -h 127.0.0.1 -p "$PGPORT" -U postgres -qc "CREATE DATABASE $db" postgres
      echo "created database $db"
    fi
  done
  echo "TEST_DATABASE_URL=postgres://postgres@127.0.0.1:$PGPORT/saveaahar_test"
}

stop() {
  if is_running; then
    as_pg "$PGBIN/pg_ctl" -D "$PGDATA_DIR" -m fast -w stop >/dev/null
    echo "postgres stopped"
  else
    echo "postgres is not running"
  fi
}

case "${1:-start}" in
  start) start ;;
  stop) stop ;;
  status) if is_running; then echo "running on port $PGPORT"; else echo "stopped"; exit 3; fi ;;
  destroy) stop; rm -rf "$BASE_DIR"; echo "removed $BASE_DIR" ;;
  *) echo "usage: $0 {start|stop|status|destroy}" >&2; exit 2 ;;
esac
