---
status: accepted
date: 2026-12-13
decision-makers: Project owner (Solution Architect)
---

# Deploy from a GitHub Actions job that runs after both checks pass

## Context and Problem Statement

V1-07 requires every merge to `main` to deploy automatically after CI
passes. What starts a deployment, and how does it sign in to the cloud?

## Decision Drivers

* Deploy only what passed the **CI** and **Docker** checks.
* Keep the pipeline visible and reviewable in the repository.
* Store no long-lived cloud keys in GitHub.
* Never run two deployments at once, or stop one midway.

## Considered Options

* A **Deploy** job in the existing workflow, gated on both checks
* The platform watches the repository and deploys by itself

## Decision Outcome

Chosen option: "a Deploy job". It runs only for pushes to `main`, after the
**CI** and **Docker** jobs pass. It builds the image once, tagged with the
commit hash, pushes it to Artifact Registry, and deploys that image by digest
(ADR-0048).

* **Sign-in:** GitHub's OpenID Connect token is exchanged for short-lived
  credentials of a deploy-only service account (Workload Identity
  Federation). Google accepts only tokens for this repository's `production`
  environment, and GitHub lets only `main` deploy to it.
* **One at a time:** the job has its own concurrency group that never cancels.
  The workflow no longer cancels runs on `main` when a newer push arrives; it
  still does on other branches and pull requests.
* **Not a required check:** it runs after merging, so it can't gate merging.

### Consequences

* Good, because nothing deploys without both checks passing.
* Good, because the whole pipeline is in `.github/workflows/ci.yml` and the
  scripts it calls.
* Good, because a leaked GitHub secret can't reach Google Cloud: there is
  none.
* Bad, because the image is built again in the Deploy job rather than reused
  from the **Docker** job, adding about a minute.

## Pros and Cons of the Options

### Deploy job

* Good, because the gate on both checks is explicit and versioned.
* Bad, because it needs more setup: Workload Identity Federation and a GitHub
  environment.

### Platform auto-deploy

* Good, because it is simpler to set up.
* Bad, because the gate and the deploy steps are hidden in the platform's
  settings.

## More Information

Decided in the V1-07 design proposal, decision D2. See
`.github/workflows/ci.yml`, `scripts/setup-google-cloud.sh` and
`docs/deployment.md`.
