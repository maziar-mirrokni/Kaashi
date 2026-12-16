---
status: accepted
date: 2026-12-13
decision-makers: Project owner (Solution Architect)
---

# Check each new version before it takes traffic

## Context and Problem Statement

A version that passes CI can still fail when deployed: a missing secret, a
database it can't reach, a startup error. How is a deployment checked, and
what do visitors see if it fails?

## Decision Drivers

* A broken version never serves visitors.
* The check doesn't change the public demo's data.
* The check confirms that the version answering is the one just deployed.

## Considered Options

* Deploy with no traffic, check, then move traffic
* Deploy directly, then check

## Decision Outcome

Chosen option: "deploy with no traffic, check, then move traffic"
(`scripts/deploy-cloud-run.sh`):

1. The image is deployed as a new Cloud Run revision with no traffic, at a
   `candidate---…` URL.
2. `scripts/check-deployment.sh` checks it, reading only: health, the
   expected version, the web page, and listing vendors.
3. If it passes, all traffic moves to the new revision and the public URL is
   checked the same way. If it fails, the previous revision keeps serving and
   the job fails.

`/api/health` now returns the build's version, the commit hash, as
`{ "status": "ok", "version": "…" }`. The image gets it from the
`KAASHI_VERSION` build argument (`dev` when not set).

### Consequences

* Good, because a version that fails its check never takes traffic.
* Good, because the check also runs against the Docker stack on every pull
  request, so it can't break unnoticed.
* Neutral, because the new revision updates the database tables when it
  starts, before it takes traffic. This is safe because those updates only
  add tables and columns (ADR-0040).

## Pros and Cons of the Options

### No traffic first

* Good, because failures don't reach visitors.
* Bad, because a deploy takes a little longer: one more check and a traffic
  switch.

### Deploy directly

* Good, because it is simpler.
* Bad, because a broken version is live until someone fixes it.

## More Information

Decided in the V1-07 design proposal, decision D3. Adding the version to
the health response extends ADR-0007.
