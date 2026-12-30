---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Serve record forms under /data, apart from the schema editor

## Context and Problem Statement

V1-10 adds a form to create and edit an object's records. At which addresses
do the record pages live, next to the schema editor's `/objects` pages?

## Decision Drivers

* Defining objects (administrators) and using them (everyone else) are
  different tasks for different people.
* Roles, from V1-14 on, should be easy to apply to one area or the other.
* Addresses that match the API.

## Considered Options

* `/data/{object}/…`, apart from the schema editor
* `/objects/{name}/records/…`, nested under the schema editor

## Decision Outcome

Chosen option: "`/data/{object}/…`":

* `/data/{object}/new`: a new record's form
* `/data/{object}/{id}`: an existing record's form
* `/data/{object}`: the list of records, added in V1-11

The paths mirror the record API (`/api/data/{object}`), just as the schema
editor's mirror the schema API (ADR-0053). Until V1-11 adds the list, an
object's page in the schema editor has a **New record** button.

### Consequences

* Good, because "only administrators may open `/objects/…`" will be one rule.
* Good, because people who only use records never pass through the schema
  editor.
* Neutral, because nesting is the more common REST style; here the split
  follows the audiences instead.

## Pros and Cons of the Options

### `/data/{object}/…`

* Good, because each audience has its own area, matching the API.
* Bad, because the link between an object and its records is less visible in
  the address.

### `/objects/{name}/records/…`

* Good, because it is the conventional nesting and reads naturally.
* Bad, because every user's addresses sit inside the administrators' area,
  and later permission rules need exceptions for them.

## More Information

Decided in the V1-10 design proposal, decision D1.
