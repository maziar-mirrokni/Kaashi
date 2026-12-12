---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Run PGlite locally and in tests unless DATABASE_URL is set

## Context and Problem Statement

Kaashi uses PostgreSQL (ADR-0035). So far `npm install && npm run dev` and
`npm test` work on a clean machine with only Node installed. How do
development and tests get a PostgreSQL database without losing that?

## Decision Drivers

* `npm install`, `npm run dev` and `npm test` keep working with only Node.
* Tests run against PostgreSQL itself, not a look-alike.
* Production (V1-07) uses a real PostgreSQL server.

## Considered Options

* PGlite (PostgreSQL compiled to WebAssembly, in-process) unless
  `DATABASE_URL` is set; CI also tests against a real PostgreSQL server
* Always require a real PostgreSQL server (Docker locally, a container in CI)

## Decision Outcome

Chosen option: "PGlite unless `DATABASE_URL` is set".

* Without `DATABASE_URL`, the server runs PGlite and keeps its data in the
  git-ignored `.data/pglite` folder at the repo root.
* With `DATABASE_URL`, it connects to a PostgreSQL server with the `pg`
  driver.
* Tests run against PGlite. When `TEST_DATABASE_URL` is set, the database
  tests also run against that server; CI provides one as a PostgreSQL service
  container, pinned by digest like the CI actions (ADR-0011).

### Consequences

* Good, because nothing beyond Node is needed to develop or test.
* Good, because both connection paths are tested on every pull request.
* Bad, because locally only PGlite is tested unless a developer sets
  `TEST_DATABASE_URL`.
* Bad, because PGlite takes a few seconds to start a new database, which makes
  the server tests slower.

## Pros and Cons of the Options

### PGlite unless `DATABASE_URL` is set

* Good, because it is real PostgreSQL with no server.
* Neutral, because PGlite allows one connection at a time, which is enough
  for development.

### Always a real server

* Good, because development and production run the same database.
* Bad, because every developer needs Docker or PostgreSQL before running the
  tests.

## More Information

Decided in the V1-05 design proposal, decision D2. V1-06 (one-command run)
and V1-07 (deployment) set `DATABASE_URL` to a real server. See
`docs/database.md`.
