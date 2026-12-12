---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# Run the Docker stack and a smoke test in CI, as a required check

## Context and Problem Statement

V1-06's acceptance criterion is that the app starts with one command on a
clean machine. Docker is not installed on every development machine. How is
the one-command run verified, now and after later changes?

## Decision Drivers

* Prove the criterion on a clean machine, not on a developer's machine.
* Catch a broken image or Compose file before it is merged.
* Keep CI fast.

## Considered Options

* A CI job that runs `docker compose up` and a smoke test, required on `main`
* Test by hand with Docker Desktop

## Decision Outcome

Chosen option: "a CI job", named **Docker**, next to the **CI** job. It runs
`docker compose up --build --wait`, then `scripts/smoke-test.sh`, which checks
the health endpoint, the web page, creating a vendor, and that the vendor is
still there after `docker compose restart app`. Logs are printed and the
stack is removed afterwards.

**Docker** is a required status check on `main` alongside **CI**
(extending ADR-0013).

### Consequences

* Good, because every pull request proves the one-command run on a clean
  machine.
* Good, because the smoke test also runs locally for anyone with Docker.
* Neutral, because it adds about 40 seconds, running in parallel with **CI**.

## Pros and Cons of the Options

### CI job

* Good, because it is automatic and uses a clean machine every time.

### Manual testing

* Good, because it shows the experience a user has.
* Bad, because it is not repeated after later changes.

## More Information

Decided in the V1-06 design proposal, decision D5. See
`.github/workflows/ci.yml` and `scripts/smoke-test.sh`.
