#!/usr/bin/env bash
# Checks a running Kaashi started with `docker compose up --build --detach --wait`:
# the API, the web app, creating an object and a record, and keeping both
# across an app restart.
# Used by CI on a clean machine; also runnable locally, including in Git Bash
# on Windows (needs only curl, grep and sed).
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000}"

# Prints a top-level string property of a compact JSON object, such as
# {"id":"…","name":"…"}. Enough for the API's own responses; not a JSON parser.
json_string() {
  grep -o "\"$1\":\"[^\"]*\"" | head -n 1 | sed -E "s/^\"$1\":\"(.*)\"$/\1/"
}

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

# The object may exist from an earlier run on the same database.
response=$(curl -sS -w '\n%{http_code}' -X POST "$BASE_URL/api/schemas" \
  -H 'Content-Type: application/json' \
  -d '{"formatVersion": 1, "name": "vendor", "fields": [
        {"name": "name", "type": "text", "required": true},
        {"name": "is_active", "type": "boolean", "required": true},
        {"name": "since", "type": "date"}]}')
status=$(echo "$response" | tail -n 1)
if [ "$status" != 201 ] && ! echo "$response" | grep -q 'problems/object-exists'; then
  fail "creating the vendor object returned HTTP $status: $(echo "$response" | head -n 1)"
fi
echo "ok: the vendor object exists"

name="Smoke test vendor $(date +%s)"
created=$(curl -fsS -X POST "$BASE_URL/api/data/vendor" \
  -H 'Content-Type: application/json' \
  -d "{\"name\": \"$name\", \"is_active\": true, \"since\": \"2024-02-29\"}")
id=$(echo "$created" | json_string id)
[ -n "$id" ] || fail "creating a vendor returned no id: $created"
echo "ok: created vendor $id"

docker compose restart app >/dev/null
wait_for_health
echo "ok: the app restarted"

curl -fsS "$BASE_URL/api/schemas/vendor" | grep -q '"name":"since"' ||
  fail "the vendor object is gone after the restart"
echo "ok: the vendor object survived the restart"

fetched=$(curl -fsS "$BASE_URL/api/data/vendor/$id") || fail "vendor $id is gone after the restart"
[ "$(echo "$fetched" | json_string name)" = "$name" ] || fail "vendor $id changed: $fetched"
[ "$(echo "$fetched" | json_string since)" = "2024-02-29" ] || fail "vendor $id lost its date: $fetched"
echo "ok: vendor $id survived the restart"

echo "Smoke test passed."
