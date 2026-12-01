---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Serve every object from one set of routes that looks up the schema per request

## Context and Problem Statement

The endpoints must be generated from the schemas, not written per object. How
are they registered with Fastify?

## Decision Drivers

* No code per object.
* V1-08 adds, changes and deletes objects while the server runs.
* Fastify cannot add routes once the server has started.

## Considered Options

* Register `/api/data/:object` and `/api/data/:object/:id` once; look up the
  object's schema on each request
* Register concrete routes per object at startup (`/api/data/vendor`, …)

## Decision Outcome

Chosen option: "one set of routes with a per-request lookup", because it
works unchanged when objects are added at runtime (V1-08), which concrete
routes cannot do without a restart. An unknown object returns 404.

### Consequences

* Good, because behaviour comes entirely from the schemas.
* Good, because adding or removing an object needs no restart once V1-08 can
  change the schemas the routes read.
* Bad, because Fastify's per-route features (request validation, per-route
  OpenAPI documentation) do not apply per object. V2-04 will generate the API
  documentation from the schemas instead.

## Pros and Cons of the Options

### One set of routes

* Good, because it supports runtime changes.
* Bad, because each request does a schema lookup (a map lookup, negligible).

### Concrete routes per object

* Good, because each object has its own route, which suits per-route
  documentation and validation.
* Bad, because new objects need a server restart.

## More Information

Decided in the V1-04 design proposal, decision D3. Implemented in
`apps/server/src/records/routes.ts`.
