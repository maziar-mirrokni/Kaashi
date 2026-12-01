---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Generate UUID v7 ids with the uuid package

## Context and Problem Statement

Records are identified by UUID v7 (ADR-0029). Node 22 has no built-in v7
generator. How are the ids generated?

## Decision Drivers

* Ids must follow RFC 9562 exactly.
* Ids created in the same millisecond must still sort in creation order.
* Keep dependencies few and well maintained.

## Considered Options

* The `uuid` package
* A helper of about 15 lines in Kaashi

## Decision Outcome

Chosen option: "the `uuid` package", because it is the standard UUID library
for JavaScript, actively maintained and free of dependencies, and it handles
the edge cases (ordering within one millisecond, the version and variant bits)
that a hand-written helper could get subtly wrong.

### Consequences

* Good, because ids are standard and ordered without code of our own.
* Neutral, because it adds one small runtime dependency to the server.

## Pros and Cons of the Options

### `uuid` package

* Good, because it is widely used and tested.
* Bad, because it is a dependency to keep up to date.

### Own helper

* Good, because there is no dependency.
* Bad, because Kaashi would own the correctness of the format.

## More Information

Decided in the V1-04 design proposal, as a follow-up to decision D5.
`uuid` 14 is used in `apps/server/src/records/store.ts`.
