---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Add a choice field type, with a stored value and a label for each option

## Context and Problem Statement

Forms need questions with a fixed set of answers: Yes / No, or any other
list, such as Low / Medium / High. How are these defined in a schema and
stored in records?

## Decision Drivers

* Any list of answers, chosen by the schema's author, not just Yes / No.
* Labels can be renamed without touching stored data.
* Fits the existing name and label rules.

## Considered Options

* Options with a stored `value` and a shown `label`
* Options as plain strings, where the label is the stored value

## Decision Outcome

Chosen option: "options with a stored `value` and a shown `label`":

```json
{ "name": "approval", "type": "choice", "required": true,
  "options": [
    { "value": "yes", "label": "Yes" },
    { "value": "no", "label": "No" },
    { "value": "needs_review", "label": "Needs review" } ] }
```

* `options` is required for `choice` fields (and `multi_choice` fields,
  ADR-0068) and not allowed on other types. There is at least one option.
* An option's `value` follows the field-name rules and is unique within the
  field. Its `label` defaults to one derived from the value.
* A record stores the value. Required means one must be chosen; optional
  may be empty (`null`).
* The column is `text`. The API checks values against the options (as for
  required fields, ADR-0039), so options can change without changing the
  table.
* The schema editor shows an options list when Choice is chosen: one row per
  option, with its value filled in from its label. The form shows a dropdown.

### Consequences

* Good, because any list of answers is possible, and labels can change freely.
* Good, because stored values stay clean for the API and later filters.
* Neutral, because editing the options of an existing field comes with
  V2-13 (schema changes).

## Pros and Cons of the Options

### Value and label

* Good, because renaming an answer is a label change only.
* Bad, because each option has two parts.

### Plain strings

* Good, because it is the simplest to write.
* Bad, because renaming an answer would mean changing every record that uses
  it.

## More Information

Decided in the V1-10 design proposal, decision D2; the owner asked for this
type to be part of V1-10. It was proposed as `enum` and named `choice` before
V1-10 was merged (ADR-0067).
