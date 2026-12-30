---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Rules for record values in create and replace requests

## Context and Problem Statement

`POST` and `PUT` send a record's values as JSON. Which values does each field
type accept, how are required and missing fields handled, and what happens to
properties the schema does not define?

## Decision Drivers

* Catch client mistakes, such as misspelt field names, early.
* A record read from the API can be changed and sent back as it is.
* Store what the client sent, without surprises.

## Considered Options

For properties outside the schema:

* Reject unknown properties; ignore system fields
* Reject unknown properties and system fields
* Ignore every property the schema does not define

## Decision Outcome

Chosen option: "reject unknown properties; ignore system fields", with these
value rules:

| Type | Accepted value |
|---|---|
| `text` | a JSON string |
| `number` | a JSON number |
| `boolean` | `true` or `false` |
| `date` | a `YYYY-MM-DD` string that is a real calendar date |

* A required field must be present and not `null`; required text must not be
  blank.
* An optional field may be left out or sent as `null`, and is stored as `null`.
* `PUT` replaces the whole record: optional fields left out become `null`.
* Values are stored exactly as sent; text is not trimmed.

ADR-0062 later changed the rules for `boolean` fields: they are never empty
(missing means `false`), and a required boolean must be `true`. ADR-0063
and ADR-0068 added the `choice` and `multi_choice` types.

### Consequences

* Good, because a typo such as `"nmae"` is rejected instead of silently lost.
* Good, because the read, change and send back round trip works.
* Bad, because a client cannot change `id` or the timestamps, and is not told
  when it tries.

## Pros and Cons of the Options

### Reject unknown properties, ignore system fields

* Good, because it is strict about mistakes but accepts the API's own output.

### Reject unknown properties and system fields

* Good, because it is strictest.
* Bad, because a client must remove system fields before sending a record
  back.

### Ignore every unknown property

* Good, because it is lenient.
* Bad, because misspelt fields are silently dropped.

## More Information

Decided in the V1-04 design proposal, decision D6. The proposal named only
the alternative of rejecting system fields; "ignore every unknown property"
is added here for context. The rules are consistent
with the strict schema format (ADR-0017). See `docs/api.md`.
