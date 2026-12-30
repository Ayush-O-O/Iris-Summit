#!/usr/bin/env bash
# Run on an isolated backup runner with encrypted temporary storage.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
work=''
source "$here/report.sh"
trap 'finish_job "$?" backup' EXIT
source "$here/vault.sh"
: "${PGSERVICE:?read-only source}" "${IRIS_B2_PRIVATE:?private portal prefix}" "${IRIS_B2_PUBLIC:?public assets prefix}"
[[ "$IRIS_B2_PRIVATE" =~ ^[A-Za-z0-9_-]+:[a-zA-Z0-9-]+/portal/?$ ]]
[[ "$IRIS_B2_PUBLIC" =~ ^[A-Za-z0-9_-]+:[a-zA-Z0-9-]+/assets/?$ ]]
work=$(mktemp -d)
id=$(date -u +%Y%m%dT%H%M%SZ)
cd "$work"
pg_dump --format=custom --no-owner --schema=iris_portal --schema=public --file=iris.dump
pg_restore --list iris.dump >/dev/null
mkdir objects assets receipts
if [[ -n "${IRIS_RECEIPTS:-}" ]]; then
  rclone copy "$IRIS_RECEIPTS" receipts
  rclone lsjson "$IRIS_RECEIPTS" --recursive --metadata > receipt-metadata.json
fi
rclone copy "$IRIS_B2_PRIVATE" objects --retries 3
rclone copy "$IRIS_B2_PUBLIC" assets --retries 3
save_archive "$id"
echo "Verified backup bytes $id"
