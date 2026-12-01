---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Return errors as RFC 9457 problem details

## Context and Problem Statement

The API returns validation errors, unknown objects and records, and errors
that Fastify raises itself, such as malformed JSON. What shape do error
responses take?

## Decision Drivers

* Every error has the same shape, whichever part of the server raised it.
* Clients can tell kinds of error apart without parsing messages.
* Prefer a standard over a format of our own.

## Considered Options

* RFC 9457 problem details (`application/problem+json`)
* A custom shape: `{ "error": { "code", "message", "issues" } }`

## Decision Outcome

Chosen option: "RFC 9457 problem details", the standard error format for HTTP
APIs, with an `issues` extension listing validation problems as
`{ path, message }`.

* Kaashi's own problem types use identifier URIs under
  `https://kaashi.dev/problems/`: `validation-failed`, `unknown-object` and
  `record-not-found`. They identify the problem and need not resolve.
* Other errors use `about:blank` with the standard HTTP status text as the
  title, as RFC 9457 recommends.
* One error handler and one not-found handler send every error this way.
  Server errors are logged and returned without details.

### Consequences

* Good, because clients handle one error shape everywhere.
* Good, because problem types are stable identifiers.
* Neutral, because the type URIs use a domain that does not serve pages.

## Pros and Cons of the Options

### RFC 9457

* Good, because it is a standard that tools and developers recognise.
* Bad, because it is slightly more verbose than needed.

### Custom shape

* Good, because it can be exactly what Kaashi needs.
* Bad, because it is one more format for clients to learn.

## More Information

Decided in the V1-04 design proposal, decision D8. Implemented in
`apps/server/src/problems.ts`; see `docs/api.md`.
