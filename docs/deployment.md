# Deployment

Every merge to `main` deploys Kaashi to [Google Cloud Run](https://cloud.google.com/run),
with its records in a [Neon](https://neon.com) PostgreSQL database. Nothing
is deployed by hand.

| Part | Where | Free-tier limits that matter |
|---|---|---|
| The app (the image built from `Dockerfile`) | Cloud Run service `kaashi`, region `us-east1` | Scales to zero when idle, so the first request after a quiet spell waits a few seconds. At most one instance runs. |
| Images | Artifact Registry repository `kaashi`, same region | The 3 newest images are kept; older ones are deleted. |
| The database URL | Secret Manager secret `kaashi-database-url` | Read by the app at startup; never stored in GitHub. |
| The database | Neon project in AWS `us-east-1` | 1 GB of storage. Suspends after 5 minutes idle and wakes in under a second. |

## How a deployment works

The **Deploy** job in `.github/workflows/ci.yml` runs on every push to `main`,
after the **CI** and **Docker** jobs pass. Pull requests never deploy.

1. **Sign in.** GitHub issues the job a short-lived OpenID Connect token,
   which Google exchanges for short-lived credentials of the `kaashi-deploy`
   service account (Workload Identity Federation). No Google key is stored in
   GitHub. Google accepts only tokens from this repository's `production`
   environment, and GitHub lets only `main` deploy to that environment.
2. **Build.** The job builds the image once, with the commit hash as its
   version (`KAASHI_VERSION`, reported by `/api/health`), and pushes it to
   Artifact Registry.
3. **Deploy and check** (`scripts/deploy-cloud-run.sh`):
   1. The image is deployed by digest as a new revision that gets **no
      traffic**, reachable only at a `candidate---…` URL.
   2. `scripts/check-deployment.sh` checks that revision: health, the expected
      version, the web page, and listing the objects. The check reads only; it
      never changes the demo's data.
   3. Only if it passes does all traffic move to the new revision, and the
      public URL is checked the same way. If it fails, the previous revision
      keeps serving and the job fails.

Deployments run one at a time and are never cancelled midway. If several
merges arrive while one is deploying, only the newest waits to deploy next.

When the new revision starts, it updates the database tables to match the
schemas (see [Database](database.md)) before it gets any traffic. Those
changes only ever add tables and columns, so the revision still serving keeps
working.

## One-time setup

Done once by the project owner. Claude Code can't do it: it needs your
accounts and a credit card.

1. **Neon.** Sign up at [neon.com](https://neon.com) and create a project in
   region **AWS US East 1 (N. Virginia)**. Under **Connect**, turn connection
   pooling **off** and copy the connection string. Change its ending to
   `?sslmode=verify-full`, which keeps the certificate check and removes a
   warning from the PostgreSQL driver.
2. **Google Cloud.** Sign up at [cloud.google.com](https://cloud.google.com),
   add a billing account (this needs a card), and create a project. Note its
   **project ID**.
3. **The gcloud CLI.** Install the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install),
   then sign in: `gcloud auth login`.
4. **Run the setup script** in Git Bash, from the repo root:

   ```bash
   scripts/setup-google-cloud.sh <project-id>
   ```

   It asks for the Neon connection string without showing it, then creates
   everything listed above: the APIs, the image repository, the secret, the
   two service accounts and their permissions, the sign-in for GitHub Actions,
   a placeholder Cloud Run service, a budget alert, and the GitHub
   `production` environment with its variables. It prints the public URL at
   the end. It is safe to run again.

The budget alert emails the billing account's administrators when spending
reaches half of, and all of, 1 a month in the billing account's currency. It
only alerts: the one-instance limit is what keeps costs down.

### GitHub environment variables

The setup script sets these on the `production` environment. None is a secret.

| Variable | Value |
|---|---|
| `GCP_PROJECT_ID` | The Google Cloud project ID |
| `GCP_REGION` | `us-east1` |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | `projects/<number>/locations/global/workloadIdentityPools/github/providers/kaashi-repo` |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | `kaashi-deploy@<project-id>.iam.gserviceaccount.com` |

### Permissions

| Account | Can |
|---|---|
| `kaashi-runtime` (runs the app) | Read the `kaashi-database-url` secret. Nothing else. |
| `kaashi-deploy` (GitHub Actions) | Push images to the `kaashi` repository, deploy Cloud Run revisions, and run them as `kaashi-runtime`. It cannot read the secret or change permissions. |

## Operating the demo

The commands below take `--project <project-id> --region us-east1`, left out
here for brevity.

| Task | How |
|---|---|
| See what is deployed | `gcloud run services describe kaashi`, or `/api/health` on the public URL, which reports the commit. |
| Read the logs | `gcloud run services logs read kaashi`, or Cloud Run's **Logs** tab. |
| Roll back | `gcloud run revisions list --service kaashi`, then `gcloud run services update-traffic kaashi --to-revisions <revision>=100`. The next merge to `main` deploys as usual. |
| Redeploy without a code change | Rerun the latest **CI** workflow run on `main` in GitHub Actions. |
| Replace the database URL | `printf '%s' '<url>' \| gcloud secrets versions add kaashi-database-url --data-file=-`, then redeploy: a revision reads the secret when it starts. |
| Empty the demo database | In Neon's SQL editor, `DROP SCHEMA data CASCADE;`, then redeploy. The tables are created again, empty, when the app starts. |

## The demo is open

Until login arrives (V1-14), anyone with the URL can create, change and delete
the demo's records. The free-tier limits bound storage and cost, and the data
can be emptied at any time. Don't enter anything real.
