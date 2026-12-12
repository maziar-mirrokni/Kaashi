---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Enforce required fields in the API only, with nullable columns

## Context and Problem Statement

The proposal for V1-05 enforced required fields in the database too, with
`NOT NULL` columns. Existing rows have no value for a new column, so adding a
required field to an object with records, or making a field required, would
fail, and the server would refuse to start. The same situation arises when
fields are added or changed through the API (V1-08, V2-13). How are required
fields enforced?

## Decision Drivers

* Adding a field, or making one required, should not be blocked by existing
  records.
* Records must not be saved without their required values.
* No story yet defines default values or filling in existing records.

## Considered Options

* A. Enforce required in the API only; all field columns are nullable
* B. Add a `default` property to the schema format and fill existing rows
  with it, keeping `NOT NULL`
* C. Keep `NOT NULL`, and refuse to start when a required field is added to
  a table with rows

## Decision Outcome

Chosen option: "A", by the owner, who found refusing to start too strict.
Every field column is nullable. The record API (ADR-0031) rejects a create or
replace without a required value. Records saved before a field became
required have `null` in it until they are next saved, and that save must
supply a value.

### Consequences

* Good, because fields can always be added or made required.
* Good, because the schema format does not need defaults yet.
* Bad, because the database does not guarantee required values, so clients
  must cope with `null` in a required field on older records.

## Pros and Cons of the Options

### A. API only

* Good, because schema changes are never blocked.
* Bad, because required values are not guaranteed for older records.

### B. Defaults

* Good, because the database can keep `NOT NULL`.
* Bad, because it extends the schema format, and some fields have no
  sensible default.

### C. Refuse to start

* Good, because the database guarantees required values.
* Bad, because it blocks a common change.

## More Information

Decided during the V1-05 design discussion, changing decisions D4 and D5.
See `docs/database.md`.
