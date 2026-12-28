---
status: accepted
date: 2026-12-27
decision-makers: Project owner (Solution Architect)
---

# Store object schemas in the database only

## Context and Problem Statement

Until V1-08, each object was defined in a JSON file in `schemas/`
(ADR-0016), loaded at startup (ADR-0024). V1-08 adds an API that creates and
deletes objects and fields at runtime. On Cloud Run (ADR-0046) the
container's files are temporary, so a schema written by the API to a file
would be lost on the next deployment. Where do schemas live, and what happens
to the files?

## Decision Drivers

* Schemas created through the API survive restarts and deployments.
* One place to look for an object's definition.
* The demo's objects can be rebuilt reproducibly.

## Considered Options

* Database only: remove `schemas/`
* Two kinds of object: files stay built-in and read-only, API objects in the
  database
* Files only seed the database at first startup

## Decision Outcome

Chosen option: "database only". Every object is created through the schema
API and kept in the database (ADR-0052). The `schemas/` folder, the file
loader and the `SCHEMA_DIR` setting are removed. The example vendor schema
lives on in the documentation and in tests.

Rebuilding an environment from a saved set of objects, such as resetting the
demo on demand or on a schedule, is a new story: V2-14.

This supersedes ADR-0016 and ADR-0024. ADR-0020 still holds for validation,
which stays in the shared package; the file loading it describes is removed.

### Consequences

* Good, because there is one source of truth, and it works the same on every
  environment.
* Good, because the schema API and, later, the schema editor UI are the only
  way to change objects, so nothing changes behind the app's back.
* Bad, because object definitions are no longer reviewed in git until V2-14
  adds saved sets.
* Bad, because a new environment starts with no objects; tests and the smoke
  test create the ones they need.
* Neutral, because existing databases keep their old object tables, unused,
  until an object of the same name is created: an empty table is then
  replaced, and one with records is refused (implementer's choice).

## Pros and Cons of the Options

### Database only

* Good, because it is the simplest model.
* Bad, because objects are not in git until V2-14.

### Built-in file objects plus API objects

* Good, because demo objects stay in git and can't be deleted through the
  open API.
* Bad, because there are two sources, with different rules, to explain.

### Files seed the database

* Bad, because editing a file after the first startup silently does nothing.

## More Information

Decided in the V1-08 design proposal, decision D1; the owner chose "database
only" over the recommended built-in file objects, and added V2-14.
