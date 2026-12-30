#!/usr/bin/env bash
# A disposable DB on an isolated cluster with required roles and extensions.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
work=''
source "$here/report.sh"
trap 'finish_job "$?" restore' EXIT
source "$here/vault.sh"
: "${PGSERVICE:?restore target service}" "${IRIS_VAULT:?backup remote}" "${1:?backup timestamp}"
[[ "$PGSERVICE" == iris_restore_drill && "$1" =~ ^[0-9]{8}T[0-9]{6}Z$ ]]
[[ "$(psql -XAtc "select current_database()='iris_restore_drill' and to_regnamespace('iris_portal') is null")" == t ]]
work=$(mktemp -d)
cd "$work"
read_archive "$1"
pg_restore --no-owner --exit-on-error --single-transaction -d 'service=iris_restore_drill' iris.dump
psql -XAt -v ON_ERROR_STOP=1 -f "$here/refs.sql" > keys
check_objects < keys
echo 'Restored isolated database and verified private files, issued artwork and public assets locally'
