---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Check forms with record rules then form rules, and decide "required on edit" in one place

## Context and Problem Statement

The form must check a record before saving it. Later, some forms may need
checks of their own on top of the record's rules. And ADR-0039 lets older
records have an empty required field (one added after they were created):
must it be filled in when such a record is edited? How is checking built so
both can change later?

## Decision Drivers

* The form and the API agree on what a valid record is.
* Room for form-specific checks without reworking the form.
* The "required on edit" rule can be changed in one place.

## Considered Options

* Record rules, then a list of form rules; one shared function for
  "required on edit", strict for now
* The same, but lenient: an already-empty required field may stay empty
* React Hook Form with its own validation

## Decision Outcome

Chosen option: "record rules, then a list of form rules; one shared function
for 'required on edit', strict for now":

* **Checking a form** (`apps/web/src/records/form.ts`): the inputs are read
  into values (a number that can't be read is reported there), then the
  record rules run (the shared `validateRecord`, which the API also runs),
  then the form rules. Problems are shown at their inputs.
* **Form rules** are a list, empty for now. A rule that must hold however a
  record is saved belongs in the record rules instead, so the API enforces
  it.
* **Required on edit:** when a record is replaced, the validator receives the
  stored values. One function in `packages/shared/src/records/validate.ts`
  decides whether a required field may be saved empty. It is strict: never.
  A lenient rule would change only that function, and would get its own ADR.

### Consequences

* Good, because the server and the form always apply the same rules.
* Good, because form rules and a lenient rule are each one change.
* Bad, because editing an older record means filling in any required field
  added since it was created.

## Pros and Cons of the Options

### Strict

* Good, because required data is filled in as records are touched.
* Bad, because a small edit can require unrelated values.

### Lenient

* Good, because an edit never asks for more than the user changed.
* Bad, because required values may stay missing for good.

### React Hook Form

* Good, because it suits large forms.
* Bad, because a second way to validate, next to the shared validator.

## More Information

Decided in the V1-10 design proposal, decision D3, as the owner revised it.
