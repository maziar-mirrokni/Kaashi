---
status: accepted
date: 2026-12-27
decision-makers: Project owner (Solution Architect)
---

# Apply each schema change at once, in one transaction

## Context and Problem Statement

A schema change touches two things: the stored schema and the object's
table. How are they kept consistent, and when does the rest of the app see
the change?

## Decision Drivers

* The stored schema and the table never disagree, even if a change fails.
* No restart after a change.
* Concurrent changes don't overwrite each other.

## Considered Options

* One transaction per change, applied in memory once it commits
* Store the schema, then sync the tables as at startup, or on a restart

## Decision Outcome

Chosen option: "one transaction per change". The schema row and the table
change (`CREATE TABLE`, `ADD COLUMN`, `DROP COLUMN`, `DROP TABLE`) commit
together or not at all. The server's map of schemas, which the record API
reads on every request (ADR-0026), is updated only after the commit, so a new
object is served at once. Changes run one at a time within the server
process.

This assumes one server process, as the deployed demo runs (at most one Cloud
Run instance). Several instances would need to reload each other's changes;
that is left until it's needed.

### Consequences

* Good, because a failed change leaves both the row and the table as they
  were.
* Good, because the record API reflects a change on the next request.
* Bad, because running more than one instance would need extra work.

## Pros and Cons of the Options

### One transaction per change

* Good, because PostgreSQL runs table changes inside transactions.

### Store, then sync

* Good, because it reuses the startup sync.
* Bad, because the sync never drops data (ADR-0040), so deletes wouldn't
  happen, and a restart would be needed.

## More Information

Decided in the V1-08 design proposal, decision D5.
