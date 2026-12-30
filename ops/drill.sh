#!/usr/bin/env bash
# Disposable local test. No provider credentials, database or remote connections.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
export RCLONE_CONFIG="$work/rclone.conf" IRIS_VAULT=iris_drill:
touch "$RCLONE_CONFIG"
printf '[iris_drill]\ntype = crypt\nremote = %s/encrypted\npassword = %s\n' "$work" "$(openssl rand -hex 32 | rclone obscure -)" > "$RCLONE_CONFIG"
source "$here/vault.sh"
mkdir -p "$work/source/objects" "$work/source/assets" "$work/restored"
cd "$work/source"
printf 'dummy dump' > iris.dump
printf 'dummy proof' > objects/payment
printf 'dummy artwork' > objects/art
printf 'dummy paper' > objects/paper
printf 'dummy image' > assets/image.webp
id=20260101T000000Z
save_archive "$id"
cd "$work/restored"
read_archive "$id"
printf '%s\n' objects/payment objects/art objects/paper assets/image.webp > keys
check_objects < keys
rm objects/payment
if check_objects < keys; then exit 1; fi
echo 'PASS local encrypted archive round trip and missing receipt detection'
