---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# PostgreSQL in Compose: a named volume, no published port, and a local-only default password

## Context and Problem Statement

The Compose setup (ADR-0041) runs PostgreSQL next to the app. How are its
data, network access and password configured, given that secrets must never
be committed?

## Decision Drivers

* Data survives restarts, and is easy to delete on purpose.
* The database is not reachable from outside.
* `docker compose up` works without any configuration, but committed values
  must not be real secrets.

## Considered Options

* Password from `.env`, with a documented local-only default
* Password required in `.env`, with no default
* A fixed password in `compose.yaml`

## Decision Outcome

Chosen option: "password from `.env`, with a documented local-only default".

* The image is `postgres:19-alpine`, pinned by digest, the same as CI.
* Data is kept in the named volume `db-data`. It survives `docker compose
  down`, and `docker compose down -v` deletes it.
* The database port is not published to the host; only the app can reach it.
* `POSTGRES_PASSWORD` comes from `.env`; if it is not set, the value
  `kaashi-local-only` is used, documented as unsuitable for deployment.
  Deployment credentials come from the hosting platform (V1-07), never from
  the repository.
* The app starts only once PostgreSQL reports healthy.

### Consequences

* Good, because one command works on a clean machine.
* Good, because the database cannot be reached from the network.
* Bad, because a committed default password exists; it protects a database
  that is reachable only from the app container.

## Pros and Cons of the Options

### Default from `.env`

* Good, because it works without configuration and can be overridden.

### Required in `.env`

* Good, because no password is committed.
* Bad, because the one command becomes two (create `.env` first).

### Fixed in `compose.yaml`

* Good, because it is simplest.
* Bad, because it cannot be changed without editing a committed file.

## More Information

Decided in the V1-06 design proposal, decision D4. The proposal named only the
recommended setup; the alternatives are added here for context. See
`compose.yaml`.
