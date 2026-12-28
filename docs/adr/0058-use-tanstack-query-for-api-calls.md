---
status: accepted
date: 2026-12-28
decision-makers: Project owner (Solution Architect)
---

# Use TanStack Query for calls to the API

## Context and Problem Statement

Every page loads data from the API, shows loading and error states, and must
show fresh data after a change: for example, the object list after an object
is created or deleted. How does the web app call the API?

## Decision Drivers

* No hand-written loading, error and refresh logic on every page.
* Pages show what the server has after every change.
* Errors from the API keep their details, so forms can show them.

## Considered Options

* TanStack Query
* Plain `fetch` in small custom hooks

## Decision Outcome

Chosen option: "TanStack Query". `apps/web/src/api.ts` calls the API and turns
every error response, an RFC 9457 problem (ADR-0033), into an `ApiError` that
keeps its type and `issues`. `apps/web/src/queries.ts` wraps each call in a
query or mutation; every change to a schema refreshes the cached objects.
Forms show a 400 response's `issues` next to the inputs they belong to.

### Consequences

* Good, because loading, errors, caching and refreshing are handled once.
* Good, because V1-10 and V1-11 reuse the same pattern for records.
* Bad, because it is one more library to learn.

## Pros and Cons of the Options

### TanStack Query

* Good, because it is the standard library for this in React.
* Bad, because it adds a dependency.

### Plain fetch in custom hooks

* Good, because there is no dependency.
* Bad, because each page would repeat the loading, error and refresh logic.

## More Information

Decided in the V1-09 design proposal, decision D3.
