---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Booleans are checkboxes: never empty, and required means checked

## Context and Problem Statement

A `boolean` field could be `true`, `false` or empty (`null`), and "required"
only meant "not empty", so `false` met it. How should a boolean behave in
the form, and what should "required" mean for it?

## Decision Drivers

* One simple input: a checkbox.
* Support required acknowledgements, such as "I accept the terms".
* The API and the form agree.

## Considered Options

* A checkbox: never empty, and required means it must be checked
* A checkbox for required booleans; Yes / No / Not set for optional ones
* A checkbox for every boolean, keeping `null` in the API

## Decision Outcome

Chosen option: "a checkbox: never empty, and required means it must be
checked", in the API as well as the form:

* A boolean is never empty. Left out or sent as `null`, it is stored as
  `false`. Rows that hold `null`, such as records created before the field
  was added, are read as `false`.
* `required: true` means the value must be `true`; the API rejects `false`
  with "must be true".
* The schema editor calls the type **Checkbox**.

A question with named answers, such as Yes / No, is a `choice` field
(ADR-0063), whose options the schema's author chooses.

This replaces, for booleans only, ADR-0031's rules that a missing optional
field is stored as `null` and that a required field only has to be present.

### Consequences

* Good, because a checkbox can't be left in a third, invisible state.
* Good, because a required checkbox works as an acknowledgement, enforced by
  the API too.
* Bad, because a required boolean can no longer be `false`; such a field must
  be optional.

## Pros and Cons of the Options

### Never empty; required means checked

* Good, because it matches what a checkbox shows.
* Bad, because it changes what `required` means for one type.

### Checkbox, or Yes / No / Not set

* Good, because "not set" stays possible.
* Bad, because two different inputs for one type, and Yes / No is better
  served by a choice field.

### Checkbox, keeping null

* Good, because the API keeps its old rules.
* Bad, because saving a record would silently turn `null` into `false`.

## More Information

Decided in the V1-10 design proposal, decision D2, as the owner revised it.
