---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Return flat records with every field, and lists in an items envelope

## Context and Problem Statement

What JSON does a client send and receive for a record, and for a list of
records? Every later client (forms, list views, lookups, workflow) builds on
this shape.

## Decision Drivers

* Simple for clients: `record.name`, not `record.data.name`.
* The same shape for reading and writing, so a record can be read, changed and
  sent back.
* V2-12 adds pagination with a total count to the list endpoint without
  breaking clients.

## Considered Options

* Flat records with system fields beside the schema fields; lists as
  `{ "items": [ … ] }`
* Nested records, with schema fields under `data`: `{ "id": …, "data": { … } }`
* Lists as a bare array `[ … ]`

## Decision Outcome

Chosen option: "flat records and an `items` envelope".

* A record has `id`, `created_at` and `updated_at`, then every schema field in
  schema order. A field without a value is `null`; every field is always
  present.
* A list is `{ "items": [ … ] }`, oldest first. V2-12 can add `total` and
  paging properties next to `items` without breaking existing clients.

Schema fields cannot clash with system fields because their names are
reserved (ADR-0017), and names starting with `_` are reserved for future
system fields (ADR-0028).

### Consequences

* Good, because clients read and write fields directly.
* Good, because every record has every field, so clients never test whether a
  key exists.
* Good, because the list response can grow without a breaking change.
* Bad, because each new system field needs a reserved name; ADR-0028 handles
  this with the `_` prefix.

## Pros and Cons of the Options

### Flat records

* Good, because it is the simplest shape for every client, and filters and
  sorts in V2-12 can name fields directly.
* Bad, because system and schema fields share one namespace.

### Nested records

* Good, because system and schema fields can never clash.
* Bad, because every client writes `record.data.name`, request and response
  shapes differ unless clients also nest, and V2-12 filters need paths such as
  `data.rating`.

### Bare array for lists

* Good, because it is the shortest response.
* Bad, because V2-12's total count has nowhere to go in the body: either the
  response becomes an object, breaking every client that treats it as an
  array, or the total moves into a header such as `X-Total-Count`.

## More Information

Decided in the V1-04 design proposal, decision D4, after the owner asked for
examples and for the case for nesting. See `docs/api.md`.
