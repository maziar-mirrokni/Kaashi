#!/usr/bin/env bash
# Checks a deployed Kaashi without changing anything: the API is healthy and
# runs the expected version, the web app is served, and the schema API can
# read from the database.
#
#   scripts/check-deployment.sh <base-url> [expected-version]
#
# The deploy job runs it against the new version before it takes traffic, and
# again against the public URL afterwards. Needs only curl, grep and sed, so
# it also runs in Git Bash on Windows.
set -euo pipefail

BASE_URL="${1:?usage: scripts/check-deployment.sh <base-url> [expected-version]}"
BASE_URL="${BASE_URL%/}"
EXPECTED_VERSION="${2:-}"

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

# A scaled-to-zero service starts on the first request, so allow time for that.
health=""
for _ in $(seq 1 30); do
  if health=$(curl -fsS --max-time 10 "$BASE_URL/api/health" 2>/dev/null); then
    break
  fi
  health=""
  sleep 2
done
[ -n "$health" ] || fail "the API did not become healthy at $BASE_URL"
echo "$health" | grep -q '"status":"ok"' || fail "unexpected health response: $health"
echo "ok: the API is healthy"

if [ -n "$EXPECTED_VERSION" ]; then
  version=$(echo "$health" | grep -o '"version":"[^"]*"' | sed -E 's/^"version":"(.*)"$/\1/')
  [ "$version" = "$EXPECTED_VERSION" ] ||
    fail "expected version $EXPECTED_VERSION, but $BASE_URL runs ${version:-an unknown version}"
  echo "ok: it runs version $version"
fi

curl -fsS --max-time 10 "$BASE_URL/" | grep -q '<div id="root">' ||
  fail "the web app is not served at $BASE_URL/"
echo "ok: the web app is served"

# Every environment has the schema list, even one with no objects yet.
objects=$(curl -fsS --max-time 10 "$BASE_URL/api/schemas") ||
  fail "listing objects failed at $BASE_URL"
echo "$objects" | grep -q '^{"items":\[' || fail "unexpected object list: ${objects:0:200}"
echo "ok: the schema API reads from the database"

echo "Deployment check passed."
