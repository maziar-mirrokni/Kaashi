---
status: accepted
date: 2026-12-13
decision-makers: Project owner (Solution Architect)
---

# Keep the deployed database URL in Google Secret Manager

## Context and Problem Statement

The deployed app needs `DATABASE_URL`, which includes the Neon password.
Where is it kept, and who can read it?

## Decision Drivers

* The secret is never committed and never printed in logs.
* As few places as possible hold it.
* Only the running app can read it.

## Considered Options

* Google Secret Manager, read by Cloud Run at startup
* A GitHub secret, passed to Cloud Run on each deploy

## Decision Outcome

Chosen option: "Secret Manager". The connection string is the secret
`kaashi-database-url`; Cloud Run gives it to the app as `DATABASE_URL` when a
revision starts. Only the app's own service account can read it; the deploy
account cannot. GitHub holds only identifiers, as environment variables:
project, region, identity provider and deploy account.

The setup script reads the connection string without showing it and sends it
straight to Secret Manager.

### Consequences

* Good, because the password exists in one place outside Neon.
* Good, because a compromised GitHub workflow can deploy, but can't read the
  password.
* Neutral, because changing the password means adding a secret version and
  redeploying (`docs/deployment.md`).

## Pros and Cons of the Options

### Secret Manager

* Good, because access is limited to the app's service account.

### GitHub secret

* Good, because it is simpler.
* Bad, because the password also lives in GitHub and passes through the
  deploy job.

## More Information

Decided in the V1-07 design proposal, decision D4.
