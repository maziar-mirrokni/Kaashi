---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Create and extend tables at startup, never drop data, and refuse type changes

## Context and Problem Statement

Schema files can change between server restarts: objects and fields are
added, removed or changed. What does the server do when a schema no longer
matches its table?

## Decision Drivers

* Data is never lost automatically.
* Common changes, such as adding a field, need no manual steps.
* A failed update leaves the database as it was.

## Considered Options

* Apply additive changes; keep removed columns and tables; refuse type
  changes
* Only create missing tables; refuse any other difference
* Drop and recreate changed tables

## Decision Outcome

Chosen option: "apply additive changes, keep removed ones, refuse type
changes", in one transaction at startup:

| Change | What happens |
|---|---|
| New object | Its table is created. |
| New field | Its column is added; existing records have `null`. |
| Field made required or optional | Nothing (ADR-0039). |
| Field or object removed | The column or table is kept with its data; a warning is logged. |
| Field type changed | The server refuses to start and lists every conflict. |

The proposal refused to start when a required field was added to a table
with rows; ADR-0039 removed that case.

### Consequences

* Good, because adding objects and fields to schema files just works.
* Good, because a conflict changes nothing: the transaction rolls back.
* Bad, because removed fields leave columns behind; the API no longer
  returns them.
* Bad, because changing a field's type needs a new field name or a manual
  table change. V1-08 and V2-13 design real migrations for changes made
  through the API.

## Pros and Cons of the Options

### Additive changes

* Good, because it handles the common changes and never loses data.

### Create only

* Good, because it is simplest.
* Bad, because adding a field to a schema file means dropping the table.

### Drop and recreate

* Good, because tables always match exactly.
* Bad, because it loses data.

## More Information

Decided in the V1-05 design proposal, decision D5, as changed by option A.
Implemented in `apps/server/src/db/sync.ts`; see `docs/database.md`.
