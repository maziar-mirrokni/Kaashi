---
status: accepted
date: 2026-12-27
decision-makers: Project owner (Solution Architect)
---

# Keep each object's schema as one JSONB row in a kaashi schema

## Context and Problem Statement

Object schemas now live in the database (ADR-0051). How are they stored?

## Decision Drivers

* One representation of the schema format, not two to keep in sync.
* Platform tables can't clash with object tables.
* Room to grow the format without database migrations.

## Considered Options

* One row per object, with the schema document as `jsonb`
* Normalised `objects` and `fields` tables

## Decision Outcome

Chosen option: "one row per object". The table is `kaashi.object_schemas`
(`name` as primary key, `document` as `jsonb`, and timestamps), in a Postgres
schema `kaashi` for Kaashi's own tables, apart from the object tables in
`data` (ADR-0038). The document is the schema as the API returns it, with
defaults applied. It is validated by the shared validator before it is
written and again when the server loads it; the server refuses to start if a
stored schema is invalid.

### Consequences

* Good, because the stored document, the API's JSON and the format spec are
  the same thing.
* Good, because new optional properties in the format need no database
  migration.
* Bad, because the database can't query or constrain individual fields; the
  validator does that.

## Pros and Cons of the Options

### One JSONB row per object

* Good, because it reuses the format and its validator unchanged.

### Normalised tables

* Good, because the database could enforce field rules.
* Bad, because it is a second representation of the format, and more SQL.

## More Information

Decided in the V1-08 design proposal, decision D2. See `docs/database.md`.
