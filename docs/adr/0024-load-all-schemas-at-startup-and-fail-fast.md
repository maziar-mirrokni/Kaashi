---
status: superseded by ADR-0051
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Load every schema at startup and refuse to start if any is invalid

## Context and Problem Statement

The generated API serves the objects defined in `schemas/`. When and how does
the server load them, and what happens when one of them is invalid?

## Decision Drivers

* A broken schema must not go unnoticed.
* The schema folder should be configurable, for tests and deployments.
* Report every invalid file at once, as schema validation already does for
  each file (ADR-0022).

## Considered Options

* Load every `*.json` file at startup; refuse to start if any is invalid
* Load every file at startup; skip invalid ones with a warning and serve the rest

## Decision Outcome

Chosen option: "refuse to start if any is invalid", because an object that
silently disappears from the API is harder to diagnose than a server that
does not start and says why.

* The folder comes from `SCHEMA_DIR`, defaulting to the repo-root `schemas/`.
  A relative path is resolved against the repo root.
* Every file is checked before failing, and all problems are listed together.
* An empty folder is allowed: the server starts with no objects and logs a
  warning.

### Consequences

* Good, because a typo in a schema is caught at startup with its location.
* Bad, because one broken schema takes the whole API down until it is fixed.
  V1-08, which changes schemas at runtime, will validate a schema before
  accepting it, so this applies to files edited by hand.

## Pros and Cons of the Options

### Fail fast

* Good, because the running API always matches the schema files.
* Bad, because nothing is served until every schema is valid.

### Skip invalid schemas

* Good, because valid objects keep working.
* Bad, because an object can vanish from the API with only a log line to say so.

## More Information

Decided in the V1-04 design proposal, decision D1. Implemented in
`apps/server/src/schema/directory.ts`.
