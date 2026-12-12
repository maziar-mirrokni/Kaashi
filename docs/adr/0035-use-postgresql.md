---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Use PostgreSQL as the database

## Context and Problem Statement

V1-05 replaces the in-memory record store with a database whose tables are
created from the object schemas. Later stories change tables at runtime
(V1-08, V2-13), deploy the app publicly (V1-07) and add filtering and sorting
(V2-12). Which database does Kaashi use?

## Decision Drivers

* Tables are created and changed from schemas, so schema changes must be
  safe to apply and to roll back.
* Real types for the field types: dates, UUIDs, timestamps, booleans.
* Easy to host for the public demo.
* Easy to run locally (see ADR-0036).

## Considered Options

* PostgreSQL
* SQLite

## Decision Outcome

Chosen option: "PostgreSQL", because its table changes run inside
transactions and roll back cleanly, it has real types for every field type,
and managed hosting is widely available. Its 63-character name limit is
already the limit of the schema format (ADR-0017).

### Consequences

* Good, because a failed table update at startup leaves the database as it
  was (ADR-0040).
* Good, because the later stories that change tables can rely on
  `ALTER TABLE`.
* Bad, because PostgreSQL is a server to run; ADR-0036 removes this for
  development and tests.

## Pros and Cons of the Options

### PostgreSQL

* Good, because of transactional table changes, rich types and concurrent
  writers.
* Bad, because production needs a database server.

### SQLite

* Good, because it is a single file with no server.
* Bad, because many table changes, such as changing a column's type, mean
  rebuilding the table by hand.
* Bad, because dates, UUIDs and booleans are stored as text or integers.
* Bad, because hosting needs a persistent disk, and it allows one writer at a
  time.

## More Information

Decided in the V1-05 design proposal, decision D1. See `docs/database.md`.
