#!/usr/bin/env bash
# One-time setup of Google Cloud and GitHub for continuous deployment.
# See docs/deployment.md for the steps before and after it.
#
#   scripts/setup-google-cloud.sh <project-id>
#
# Run it from the repo root, signed in with `gcloud auth login` (as an owner
# of the project) and `gh auth login` (as an admin of the repository). It asks
# for the database connection string unless DATABASE_URL is set; the string
# goes straight into Secret Manager and is never printed or written to disk.
#
# Safe to run again: it skips what already exists and reapplies permissions.
set -euo pipefail

PROJECT_ID="${1:?usage: scripts/setup-google-cloud.sh <project-id>}"
REGION="${GCP_REGION:-us-east1}"

SERVICE="kaashi"
REPOSITORY="kaashi"
SECRET="kaashi-database-url"
RUNTIME_SA="kaashi-runtime@${PROJECT_ID}.iam.gserviceaccount.com"
DEPLOY_SA="kaashi-deploy@${PROJECT_ID}.iam.gserviceaccount.com"
POOL="github"
PROVIDER="kaashi-repo"
ENVIRONMENT="production"
BUDGET_NAME="Kaashi"

cd "$(dirname "$0")/.."

step() {
  echo
  echo "== $*"
}

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

exists() {
  "$@" >/dev/null 2>&1
}

# New service accounts take a few seconds to become usable in IAM bindings.
retry() {
  for attempt in 1 2 3 4 5 6; do
    if "$@" >/dev/null; then
      return 0
    fi
    echo "   retrying in 10 seconds ($attempt/6)"
    sleep 10
  done
  fail "giving up: $*"
}

step "Checking the GitHub repository and the Google Cloud project"
GITHUB_REPO=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format 'value(projectNumber)')
BILLING_ACCOUNT=$(gcloud billing projects describe "$PROJECT_ID" --format 'value(billingAccountName)')
BILLING_ACCOUNT="${BILLING_ACCOUNT#billingAccounts/}"
[ -n "$BILLING_ACCOUNT" ] || fail "project $PROJECT_ID has no billing account; link one first"
echo "Repository $GITHUB_REPO, project $PROJECT_ID ($PROJECT_NUMBER), region $REGION"

step "Enabling the Google Cloud APIs (this can take a minute)"
gcloud services enable --project "$PROJECT_ID" \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  secretmanager.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  sts.googleapis.com \
  cloudresourcemanager.googleapis.com \
  cloudbilling.googleapis.com \
  billingbudgets.googleapis.com

step "Image repository $REPOSITORY, keeping the 3 newest images"
exists gcloud artifacts repositories describe "$REPOSITORY" \
  --project "$PROJECT_ID" --location "$REGION" ||
  gcloud artifacts repositories create "$REPOSITORY" \
    --project "$PROJECT_ID" --location "$REGION" \
    --repository-format docker --description "Kaashi app images"
gcloud artifacts repositories set-cleanup-policies "$REPOSITORY" \
  --project "$PROJECT_ID" --location "$REGION" \
  --policy deploy/artifact-cleanup-policy.json --no-dry-run >/dev/null

step "Database connection string in Secret Manager ($SECRET)"
if exists gcloud secrets describe "$SECRET" --project "$PROJECT_ID"; then
  echo "Already stored. To replace it, see docs/deployment.md."
else
  if [ -z "${DATABASE_URL:-}" ]; then
    read -rsp "Paste the Neon connection string, then press Enter: " DATABASE_URL
    echo
  fi
  [[ "$DATABASE_URL" =~ ^postgres(ql)?:// ]] ||
    fail "that is not a PostgreSQL connection string (postgresql://...)"
  printf '%s' "$DATABASE_URL" | gcloud secrets create "$SECRET" \
    --project "$PROJECT_ID" --replication-policy automatic --data-file=-
fi

step "Service accounts: kaashi-runtime runs the app, kaashi-deploy deploys it"
exists gcloud iam service-accounts describe "$RUNTIME_SA" --project "$PROJECT_ID" ||
  gcloud iam service-accounts create kaashi-runtime \
    --project "$PROJECT_ID" --display-name "Kaashi app on Cloud Run"
exists gcloud iam service-accounts describe "$DEPLOY_SA" --project "$PROJECT_ID" ||
  gcloud iam service-accounts create kaashi-deploy \
    --project "$PROJECT_ID" --display-name "Kaashi deployments from GitHub Actions"

step "Permissions"
# The app may read the database secret, and nothing else.
retry gcloud secrets add-iam-policy-binding "$SECRET" --project "$PROJECT_ID" \
  --member "serviceAccount:$RUNTIME_SA" --role roles/secretmanager.secretAccessor
# The deployer may push images, deploy Cloud Run revisions, and run them as the app's account.
retry gcloud artifacts repositories add-iam-policy-binding "$REPOSITORY" \
  --project "$PROJECT_ID" --location "$REGION" \
  --member "serviceAccount:$DEPLOY_SA" --role roles/artifactregistry.writer
retry gcloud projects add-iam-policy-binding "$PROJECT_ID" --condition None \
  --member "serviceAccount:$DEPLOY_SA" --role roles/run.developer
retry gcloud iam service-accounts add-iam-policy-binding "$RUNTIME_SA" --project "$PROJECT_ID" \
  --member "serviceAccount:$DEPLOY_SA" --role roles/iam.serviceAccountUser

step "Sign-in from GitHub Actions without keys (Workload Identity Federation)"
exists gcloud iam workload-identity-pools describe "$POOL" \
  --project "$PROJECT_ID" --location global ||
  gcloud iam workload-identity-pools create "$POOL" \
    --project "$PROJECT_ID" --location global --display-name "GitHub Actions"
# Only jobs of this repository that run in its production environment get a
# token. The token's subject starts with the repository's prefix: by default
# repo:<owner>/<repo>, or with immutable subjects repo:<owner>@<id>/<repo>@<id>,
# which GitHub reports, so ask GitHub rather than assume.
OIDC_SUBJECT=$(gh api "repos/$GITHUB_REPO/actions/oidc/customization/sub")
[[ "$OIDC_SUBJECT" == *'"use_default":true'* ]] ||
  fail "the repository uses a custom OIDC subject template, which this script doesn't support"
SUBJECT_PREFIX=$(echo "$OIDC_SUBJECT" | sed -nE 's/.*"sub_claim_prefix":"([^"]*)".*/\1/p')
GITHUB_SUBJECT="${SUBJECT_PREFIX:-repo:${GITHUB_REPO}}:environment:${ENVIRONMENT}"
echo "GitHub Actions token subject: $GITHUB_SUBJECT"
if exists gcloud iam workload-identity-pools providers describe "$PROVIDER" \
  --project "$PROJECT_ID" --location global --workload-identity-pool "$POOL"; then
  gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" \
    --project "$PROJECT_ID" --location global --workload-identity-pool "$POOL" \
    --attribute-condition "assertion.sub == '${GITHUB_SUBJECT}'" >/dev/null
else
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" \
    --project "$PROJECT_ID" --location global --workload-identity-pool "$POOL" \
    --display-name "Kaashi repository" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository" \
    --attribute-condition "assertion.sub == '${GITHUB_SUBJECT}'"
fi
retry gcloud iam service-accounts add-iam-policy-binding "$DEPLOY_SA" --project "$PROJECT_ID" \
  --role roles/iam.workloadIdentityUser \
  --member "principal://iam.googleapis.com/projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/subject/${GITHUB_SUBJECT}"

step "Cloud Run service $SERVICE (a placeholder until the first deployment)"
if ! exists gcloud run services describe "$SERVICE" --project "$PROJECT_ID" --region "$REGION"; then
  gcloud run deploy "$SERVICE" --project "$PROJECT_ID" --region "$REGION" \
    --image us-docker.pkg.dev/cloudrun/container/hello \
    --service-account "$RUNTIME_SA" \
    --allow-unauthenticated --max-instances 1 --quiet
fi
PUBLIC_URL=$(gcloud run services describe "$SERVICE" \
  --project "$PROJECT_ID" --region "$REGION" --format 'value(status.url)')

step "Budget alert: an email when spending reaches half of, and all of, 1 a month"
# The Budgets API needs a project to charge its quota to; with a personal
# sign-in, gcloud would otherwise use its own project, where the API is off.
if gcloud billing budgets list --billing-project "$PROJECT_ID" \
  --billing-account "$BILLING_ACCOUNT" \
  --format 'value(displayName)' | grep -qx "$BUDGET_NAME"; then
  echo "Already exists."
else
  # The amount is in the billing account's currency.
  gcloud billing budgets create --billing-project "$PROJECT_ID" \
    --billing-account "$BILLING_ACCOUNT" \
    --display-name "$BUDGET_NAME" --budget-amount 1 \
    --filter-projects "projects/$PROJECT_ID" \
    --threshold-rule percent=0.5 --threshold-rule percent=1.0 >/dev/null
fi

step "GitHub environment $ENVIRONMENT: only main may deploy"
gh api --method PUT "repos/$GITHUB_REPO/environments/$ENVIRONMENT" \
  -F "deployment_branch_policy[protected_branches]=false" \
  -F "deployment_branch_policy[custom_branch_policies]=true" >/dev/null
if ! gh api "repos/$GITHUB_REPO/environments/$ENVIRONMENT/deployment-branch-policies" \
  --jq '.branch_policies[].name' | grep -qx main; then
  gh api --method POST "repos/$GITHUB_REPO/environments/$ENVIRONMENT/deployment-branch-policies" \
    -f name=main -f type=branch >/dev/null
fi
# Identifiers only: none of these is a secret.
gh variable set GCP_PROJECT_ID --repo "$GITHUB_REPO" --env "$ENVIRONMENT" --body "$PROJECT_ID"
gh variable set GCP_REGION --repo "$GITHUB_REPO" --env "$ENVIRONMENT" --body "$REGION"
gh variable set GCP_WORKLOAD_IDENTITY_PROVIDER --repo "$GITHUB_REPO" --env "$ENVIRONMENT" \
  --body "projects/${PROJECT_NUMBER}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}"
gh variable set GCP_DEPLOY_SERVICE_ACCOUNT --repo "$GITHUB_REPO" --env "$ENVIRONMENT" \
  --body "$DEPLOY_SA"

echo
echo "Setup complete. The app will be served at: $PUBLIC_URL"
echo "Every merge to main now deploys there once the CI and Docker checks pass."
