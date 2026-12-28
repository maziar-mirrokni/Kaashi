---
status: accepted
date: 2026-12-27
decision-makers: Project owner (Solution Architect)
---

# Deleting an object or a field drops its table or column

## Context and Problem Statement

The schema API deletes objects and fields. What happens to the records of a
deleted object, and to the values of a deleted field?

## Decision Drivers

* Predictable: after a delete, the name can be reused cleanly.
* Simple for the API and for the V1-09 UI.
* No data lost without an explicit request.

## Considered Options

* Drop the table or column
* Keep the data, hidden from the API
* Refuse while data exists

## Decision Outcome

Chosen option: "drop the table or column". Deleting an object drops its table
and all its records; deleting a field drops its column and its values. It is
permanent, and the documentation says so; the V1-09 UI will ask for
confirmation.

This doesn't contradict ADR-0040: startup still never drops data on its own.
Here the deletion is an explicit request.

### Consequences

* Good, because a deleted name can be created again, with any field types,
  and starts empty.
* Bad, because a mistaken delete can't be undone.

## Pros and Cons of the Options

### Drop

* Good, because it is simple and predictable.
* Bad, because there is no undo.

### Keep the data hidden

* Good, because data could be recovered.
* Bad, because re-adding a field with the same name but another type would
  make startup fail (ADR-0040), unless hidden columns were renamed.

### Refuse while data exists

* Good, because data is never lost.
* Bad, because records would have to be deleted one by one first.

## More Information

Decided in the V1-08 design proposal, decision D4. See `docs/database.md`.
