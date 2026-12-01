---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Identify records with UUID v7 and timestamp them in ISO 8601 UTC

## Context and Problem Statement

Every record needs an id and creation and update times. What format do they
take?

## Decision Drivers

* Ids must not reveal how many records exist.
* Ids should index well in the database (V1-05).
* Timestamps must be unambiguous across time zones.

## Considered Options

* Random UUID v4 from `crypto.randomUUID()`
* Time-ordered UUID v7
* Sequential integers

## Decision Outcome

Chosen option: "time-ordered UUID v7", chosen by the owner over the proposed
UUID v4. Version 7 ids begin with their creation time, so they sort in
creation order, which suits database indexes.

`created_at` and `updated_at` are set by the server as ISO 8601 strings in UTC
(`2026-11-30T14:03:12.481Z`), as proposed.

A malformed id in a URL is treated like any unknown id: 404.

### Consequences

* Good, because ids are unguessable in practice and reveal no record count.
* Good, because ids sort by creation time.
* Bad, because Node 22 has no built-in v7 generator, so a library is needed
  (ADR-0030).
* Neutral, because an id reveals when its record was created, which
  `created_at` shows anyway.

## Pros and Cons of the Options

### UUID v4

* Good, because Node generates it without a dependency.
* Bad, because random ids scatter database index inserts.

### UUID v7

* Good, because ids sort by creation time and index well.
* Bad, because it needs a library.

### Sequential integers

* Good, because they are short and human-friendly.
* Bad, because they reveal how many records exist and need coordination in
  the database. Human-friendly numbers such as "PR-1042" can be a regular
  field later.

## More Information

Decided in the V1-04 design proposal, decision D5.
