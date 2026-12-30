# Sourced only by the isolated backup and restore runners.
: "${IRIS_VAULT:?dedicated rclone crypt remote}"
[[ "$IRIS_VAULT" =~ ^[a-zA-Z0-9_-]+:$ ]]
rclone listremotes --long | awk -v vault="$IRIS_VAULT" '$1==vault && $2=="crypt"{ok=1} END{exit !ok}'

save_archive() {
  local target="${IRIS_VAULT}iris/$1"
  find . -type f ! -path "./SHA256SUMS" -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
  rclone copy . "$target" --immutable
  rclone check . "$target" --download
  # Never restore a partial run, even if its manifest was copied first.
  printf '%s\n' "$1" > COMPLETE
  rclone copyto COMPLETE "$target/COMPLETE" --immutable
}
read_archive() {
  [[ "$1" =~ ^[0-9]{8}T[0-9]{6}Z$ ]]
  rclone copy "${IRIS_VAULT}iris/$1" .
  [[ -f COMPLETE && "$(cat COMPLETE)" == "$1" ]]
  sha256sum --check --strict --quiet SHA256SUMS
}
check_objects() {
  local key
  while IFS= read -r key; do
    [[ "$key" =~ ^objects/[A-Za-z0-9_-]+$ || "$key" =~ ^assets/[A-Za-z0-9_-]+\.(pdf|jpg|jpeg|png|webp)$ ]] || return 1
    [[ -f "$key" && -s "$key" && ! -L "$key" ]] || return 1
  done
}
