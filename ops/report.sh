# Only two fixed keys, no usernames, errors, connection details or file names.
report_result() {
  local job=$1 code=$2 state=failed
  [[ "$job" == backup || "$job" == restore ]] || return 1
  if [[ -z "${IRIS_REPORT_REMOTE:-}" ]]; then
    echo 'Dashboard reporting is not configured.' >&2
    return 0
  fi
  [[ "$IRIS_REPORT_REMOTE" =~ ^[A-Za-z0-9_-]+:[A-Za-z0-9-]+/portal$ ]] || return 1
  if [[ "$code" == 0 ]]; then state=passed; fi
  printf '{"job":"%s","result":"%s"}\n' "$job" "$state" |
    rclone rcat "$IRIS_REPORT_REMOTE/iris-health-$job" --retries 2 --timeout 20s
}
finish_job() {
  local code=$1 job=$2
  trap - EXIT
  if [[ -n "${work:-}" ]]; then rm -rf -- "$work"; fi
  if ! report_result "$job" "$code"; then
    echo "Dashboard report failed for $job (job exit $code)" >&2
    if [[ "$code" == 0 ]]; then code=2; fi
  fi
  exit "$code"
}
