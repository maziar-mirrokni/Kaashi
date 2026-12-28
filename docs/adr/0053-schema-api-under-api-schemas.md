---
status: accepted
date: 2026-12-27
decision-makers: Project owner (Solution Architect)
---

# Serve the schema API under /api/schemas, with fields as a sub-resource

## Context and Problem Statement

V1-08 adds an API to list, create and delete objects and their fields. What
are its URLs, request bodies and errors?

## Decision Drivers

* Consistent with the record API (ADR-0025, ADR-0027, ADR-0033).
* Bodies in the documented schema format, so clients learn one format.
* Every error case distinguishable by clients, such as the V1-09 UI.

## Considered Options

* `/api/schemas/{object}`, with `/fields/{field}` under it
* A metadata namespace such as `/api/meta/objects/{object}`

## Decision Outcome

Chosen option: "`/api/schemas`":

| Method and path | Action |
|---|---|
| `GET /api/schemas` | List objects, oldest first, as `{ "items": [ … ] }` |
| `POST /api/schemas` | Create an object; the body is a schema document. `201` |
| `GET /api/schemas/{object}` | One object |
| `DELETE /api/schemas/{object}` | Delete an object. `204` |
| `POST /api/schemas/{object}/fields` | Add a field at the end; the body is one field. `201` |
| `GET /api/schemas/{object}/fields/{field}` | One field |
| `DELETE /api/schemas/{object}/fields/{field}` | Delete a field. `204` |

Responses are schemas and fields with defaults applied. Errors are problem
details: `400` for an invalid schema or field (every issue, with paths
relative to the body); `404` for an unknown object or field; `409` when a
name is taken, when a table with records is left under the name, or when
deleting an object's last field. Editing existing objects and fields is left
to V2-13.

The shared package gains `validateNewField()`, so the V1-09 UI can check a
field before sending it.

### Consequences

* Good, because `/api/schemas/vendor` sits beside `/api/data/vendor` and reads
  naturally.
* Good, because every refusal has its own problem type.
* Neutral, because `GET /api/schemas/{object}/fields/{field}` was added so the
  `Location` of a new field leads somewhere (implementer's choice).

## Pros and Cons of the Options

### /api/schemas

* Good, because it mirrors the record API.

### /api/meta/objects

* Good, because it leaves room for other metadata.
* Bad, because it is longer, and no other metadata is planned yet.

## More Information

Decided in the V1-08 design proposal, decision D3. See `docs/api.md`.
