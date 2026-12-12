---
status: accepted
date: 2026-12-11
decision-makers: Project owner (Solution Architect)
---

# Access the database with plain parameterised SQL, without an ORM or query builder

## Context and Problem Statement

The server reads and writes tables that are defined at runtime by the object
schemas. How does the code talk to the database?

## Decision Drivers

* Tables are not known when the code is compiled.
* Values must never be put into SQL text, to rule out SQL injection.
* The same code must work with PGlite and the `pg` driver (ADR-0036).

## Considered Options

* Plain SQL through a small `Database` interface, with parameters for values
  and quoted names
* Kysely (a query builder)
* An ORM such as Prisma or Drizzle

## Decision Outcome

Chosen option: "plain SQL through a small `Database` interface", with
`query(sql, params)` and `transaction(work)`, which both PGlite and `pg`
provide almost as is. Values are always passed as parameters. Table and
column names come from validated schema names and are quoted as well.

### Consequences

* Good, because there is no dependency to learn and nothing hides the SQL.
* Good, because PGlite and PostgreSQL share every query.
* Bad, because queries are built by hand; V2-12's filters and sorting may
  justify a query builder then.

## Pros and Cons of the Options

### Plain SQL

* Good, because it is small and direct.
* Bad, because composing queries takes care.

### Kysely

* Good, because it composes queries well.
* Bad, because its main benefit, type-checked queries, is lost on tables
  defined at runtime.

### An ORM

* Good, because it maps tables to classes.
* Bad, because it expects tables to be known when the code is compiled.

## More Information

Decided in the V1-05 design proposal, decision D3. Implemented in
`apps/server/src/db/database.ts`.
