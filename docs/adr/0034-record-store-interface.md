---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Keep records behind a RecordStore interface, in memory for now

## Context and Problem Statement

V1-04 keeps records in memory; V1-05 moves them to a database. How do the
routes access records so that the switch does not rewrite them?

## Decision Drivers

* V1-05 replaces storage without touching the routes.
* Keep the in-memory version simple.

## Considered Options

* A `RecordStore` interface with an in-memory implementation
* A `Map` used directly in the routes

## Decision Outcome

Chosen option: "a `RecordStore` interface", with asynchronous `list`, `get`,
`create`, `replace` and `delete` methods and a `MemoryRecordStore` that keeps
a `Map` of records per object. The store assigns ids and timestamps and
returns copies, so callers cannot change stored records by accident. Lists are
in creation order.

### Consequences

* Good, because V1-05 adds a database implementation and swaps it in.
* Good, because tests can pass in a store with a fixed clock and ids.
* Bad, because records are lost when the server stops, until V1-05.

## Pros and Cons of the Options

### Interface

* Good, because storage is replaceable.
* Bad, because it adds a small layer.

### Map in the routes

* Good, because it is the least code now.
* Bad, because V1-05 would rewrite the routes.

## More Information

Decided in the V1-04 design proposal, decision D9. Implemented in
`apps/server/src/records/store.ts`.
