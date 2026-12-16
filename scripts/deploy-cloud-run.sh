#!/usr/bin/env bash
# Deploys a Kaashi image to Google Cloud Run without downtime or risk to the
# live version (ADR-0048):
#   1. deploy the image as a new revision that gets no traffic, at a private
#      "candidate" URL;
#   2. check that revision with scripts/check-deployment.sh, read-only;
#   3. only if it passes, move all traffic to it and check the public URL.
# If the check fails, the current version keeps serving and the script fails.
#
# Run by the Deploy job in .github/workflows/ci.yml, signed in to Google Cloud.
# The service must exist already; scripts/setup-google-cloud.sh creates it.
#
# Environment:
#   GCP_PROJECT_ID, GCP_REGION   where the service runs
#   IMAGE                        the image to deploy, by digest
#   VERSION                      the commit the image was built from
#   CLOUD_RUN_SERVICE            the service name (default: kaashi)
set -euo pipefail

: "${GCP_PROJECT_ID:?GCP_PROJECT_ID is not set}"
: "${GCP_REGION:?GCP_REGION is not set}"
: "${IMAGE:?IMAGE is not set}"
: "${VERSION:?VERSION is not set}"
SERVICE="${CLOUD_RUN_SERVICE:-kaashi}"
RUNTIME_SERVICE_ACCOUNT="kaashi-runtime@${GCP_PROJECT_ID}.iam.gserviceaccount.com"
DATABASE_SECRET="kaashi-database-url"
CANDIDATE_TAG="candidate"

cd "$(dirname "$0")/.."

# Prints a value from the service's description (JSON on stdin).
service_value() {
  node -e '
    const service = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const values = {
      revision: service.status.latestCreatedRevisionName,
      publicUrl: service.status.url,
      candidateUrl: service.status.traffic.find((t) => t.tag === process.argv[2])?.url,
    };
    const value = values[process.argv[1]];
    if (!value) throw new Error(`No ${process.argv[1]} in the service description`);
    console.log(value);
  ' "$1" "$CANDIDATE_TAG"
}

echo "== Deploying $IMAGE as a new revision without traffic"
gcloud run deploy "$SERVICE" \
  --project "$GCP_PROJECT_ID" \
  --region "$GCP_REGION" \
  --image "$IMAGE" \
  --no-traffic \
  --tag "$CANDIDATE_TAG" \
  --service-account "$RUNTIME_SERVICE_ACCOUNT" \
  --set-secrets "DATABASE_URL=${DATABASE_SECRET}:latest" \
  --port 3000 \
  --cpu 1 \
  --memory 512Mi \
  --cpu-boost \
  --min-instances 0 \
  --max-instances 1 \
  --quiet

description=$(gcloud run services describe "$SERVICE" \
  --project "$GCP_PROJECT_ID" --region "$GCP_REGION" --format json)
revision=$(echo "$description" | service_value revision)
candidate_url=$(echo "$description" | service_value candidateUrl)
public_url=$(echo "$description" | service_value publicUrl)

echo
echo "== Checking revision $revision at $candidate_url"
if ! scripts/check-deployment.sh "$candidate_url" "$VERSION"; then
  echo "The new revision failed its check; the current version keeps serving." >&2
  exit 1
fi

echo
echo "== Moving all traffic to $revision"
gcloud run services update-traffic "$SERVICE" \
  --project "$GCP_PROJECT_ID" \
  --region "$GCP_REGION" \
  --to-revisions "$revision=100" \
  --quiet

echo
echo "== Checking the public URL $public_url"
scripts/check-deployment.sh "$public_url" "$VERSION"

if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "url=$public_url" >>"$GITHUB_OUTPUT"
fi
echo
echo "Deployed version $VERSION to $public_url"
