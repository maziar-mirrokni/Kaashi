---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Store each object in its own table, in a Postgres schema named data

## Context and Problem Statement

The story asks for a table created automatically from each object schema.
Where do the tables live, what are they called, and how do field types map to
column types?

## Decision Drivers

* An object name must never clash with a table Kaashi adds for itself later
  (users, audit log).
* Real column types for every field type.
* Records come back in creation order.

## Considered Options

* One table per object in a Postgres schema named `data` (`data.vendor`)
* One table per object with a name prefix in the default schema
  (`obj_vendor`)
* One table for all records, storing values as JSONB

## Decision Outcome

Chosen option: "one table per object in a `data` schema", matching the
`/api/data/` URLs (ADR-0025).

| Field | Column |
|---|---|
| `id` | `uuid` primary key |
| `created_at`, `updated_at` | `timestamptz`, not null |
| `text` | `text` |
| `number` | `double precision` |
| `boolean` | `boolean` |
| `date` | `date`, returned as `YYYY-MM-DD` |

Field columns are nullable (ADR-0039). Lists are sorted by `id`: UUID v7 ids
sort in creation order (ADR-0029). How to store money is still deferred
(ADR-0018).

### Consequences

* Good, because object tables and Kaashi's own tables can never collide.
* Good, because columns have real types and can be indexed.
* Bad, because every schema change needs a table change (ADR-0040).

## Pros and Cons of the Options

### A `data` schema

* Good, because it separates object tables cleanly.

### A name prefix

* Good, because it works in any database.
* Bad, because it is less tidy, and the prefix shortens the names available.

### One JSONB table

* Good, because schema changes never need a table change.
* Bad, because the story requires a table created from each schema, and it
  gives up real types and per-field indexes.

## More Information

Decided in the V1-05 design proposal, decision D4, apart from `NOT NULL` on
required fields, which the owner rejected (ADR-0039). See
`docs/database.md`.
