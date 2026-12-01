---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Validate records with a shared validator instead of Fastify's JSON Schema validation

## Context and Problem Statement

Record bodies must be checked against the object's schema. The API needs this
now; the generated forms (V1-10) need the same rules in the browser. Where does
record validation live?

## Decision Drivers

* One set of rules and messages for the API and the forms.
* Rules such as "a real calendar date" and "required text is not blank".
* Messages in the same `{ path, message }` style as schema errors (ADR-0022).
* Fit the single set of routes (ADR-0026).

## Considered Options

* `validateRecord(schema, body)` in `packages/shared`
* Fastify's built-in validation (Ajv) with a JSON Schema generated per object

## Decision Outcome

Chosen option: "`validateRecord` in `packages/shared`", because the browser
forms can run exactly the same rules, and it works with one set of routes,
where Fastify's validation is attached per route.

ADR-0004 listed Fastify's JSON Schema validation as a likely benefit. It
remains in use for fixed routes such as `/api/health`.

### Consequences

* Good, because the API and the forms cannot disagree about what is valid.
* Good, because every problem is reported at once, in readable messages.
* Bad, because a JSON Schema per object, which V2-04's API documentation may
  want, has to be generated separately.

## Pros and Cons of the Options

### Shared validator

* Good, because one implementation serves server and browser.
* Bad, because it does not use Fastify's built-in validation.

### Fastify and Ajv

* Good, because it is fast and built in, and the generated JSON Schemas could
  feed OpenAPI.
* Bad, because the forms would need their own copy of the rules, messages are
  harder to make readable, and it needs a route per object.

## More Information

Decided in the V1-04 design proposal, decision D7. Implemented in
`packages/shared/src/records/validate.ts`.
