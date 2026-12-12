#!/usr/bin/env bash
# Checks a running Kaashi started with `docker compose up --build --detach --wait`:
# the API, the web app, creating a record, and keeping it across an app restart.
# Used by CI on a clean machine; also runnable locally (needs curl and jq).
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

wait_for_health() {
  for _ in $(seq 1 60); do
    if curl -fsS "$BASE_URL/api/health" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  fail "the API did not become healthy at $BASE_URL"
}

wait_for_health
echo "ok: the API is healthy"

curl -fsS "$BASE_URL/" | grep -q '<div id="root">' || fail "the web app is not served at /"
echo "ok: the web app is served"

name="Smoke test vendor $(date +%s)"
created=$(curl -fsS -X POST "$BASE_URL/api/data/vendor" \
  -H 'Content-Type: application/json' \
  -d "{\"name\": \"$name\", \"is_active\": true, \"since\": \"2024-02-29\"}")
id=$(echo "$created" | jq -r '.id')
[ -n "$id" ] && [ "$id" != "null" ] || fail "creating a vendor returned no id: $created"
echo "ok: created vendor $id"

docker compose restart app >/dev/null
wait_for_health
echo "ok: the app restarted"

fetched=$(curl -fsS "$BASE_URL/api/data/vendor/$id") || fail "vendor $id is gone after the restart"
[ "$(echo "$fetched" | jq -r '.name')" = "$name" ] || fail "vendor $id changed: $fetched"
[ "$(echo "$fetched" | jq -r '.since')" = "2024-02-29" ] || fail "vendor $id lost its date: $fetched"
echo "ok: vendor $id survived the restart"

echo "Smoke test passed."
