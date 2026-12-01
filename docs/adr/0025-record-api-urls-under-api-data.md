---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Serve records under /api/data/{object}

## Context and Problem Statement

Every object gets create, list, read, replace and delete endpoints. Which URLs
do they use, given that the API also has system routes such as `/api/health`
and, later, schema management and authentication?

## Decision Drivers

* An object name must never clash with a system route.
* URLs should be short and predictable.

## Considered Options

* `/api/data/{object}` and `/api/data/{object}/{id}`
* `/api/{object}` and `/api/{object}/{id}`
* `/api/objects/{object}/records/{id}`

## Decision Outcome

Chosen option: "`/api/data/{object}`", because the `data` prefix gives
objects a namespace of their own at the cost of one path segment.

| Method and path | Action | Success |
|---|---|---|
| `GET /api/data/{object}` | List records | 200 |
| `POST /api/data/{object}` | Create a record | 201, with a `Location` header |
| `GET /api/data/{object}/{id}` | Read a record | 200 |
| `PUT /api/data/{object}/{id}` | Replace a record | 200 |
| `DELETE /api/data/{object}/{id}` | Delete a record | 204 |

PATCH arrives with V2-12 and URL versioning with V2-05.

### Consequences

* Good, because an object can be named `health`, `schemas` or `auth` without
  breaking anything.
* Neutral, because URLs are one segment longer.

## Pros and Cons of the Options

### `/api/data/{object}`

* Good, because objects and system routes cannot collide.
* Neutral, because of the extra segment.

### `/api/{object}`

* Good, because it is the shortest.
* Bad, because objects share a namespace with system routes, so some object
  names would have to be forbidden.

### `/api/objects/{object}/records/{id}`

* Good, because it is unambiguous.
* Bad, because it is verbose for every call.

## More Information

Decided in the V1-04 design proposal, decision D2. See `docs/api.md`.
