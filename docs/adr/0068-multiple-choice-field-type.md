---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Add a multiple-choice field type: an array of option values, never empty

## Context and Problem Statement

Some questions allow several answers, such as "Which departments?". A
`choice` field (ADR-0063) holds one option only. How does a field that
holds several options work in the schema, the API, the database and the
form?

## Decision Drivers

* Uses the same options as `choice`, so both are defined the same way.
* A record's value is unambiguous: no difference between "nothing chosen"
  and "not set".
* The same choices always compare equal, for later filters.
* Usable with a keyboard and a screen reader.

## Considered Options

* Storage: a PostgreSQL `text[]` column, or a `jsonb` column
* Form input: a group of checkboxes, or a dropdown that allows several
  choices

## Decision Outcome

Chosen options: "a `text[]` column" and "a group of checkboxes".

```json
{ "name": "departments", "type": "multi_choice",
  "options": [
    { "value": "it", "label": "IT" },
    { "value": "finance", "label": "Finance" } ] }
```

* **Options:** the same `options` list as `choice`, with a stored value and a
  shown label each, and the same options editor in the schema editor.
* **API value:** a JSON array of option values, such as `["it", "finance"]`.
  * Never empty: left out or `null`, it is stored and returned as `[]`, as a
    checkbox is `false` (ADR-0062).
  * Required means at least one option is chosen.
  * A value that is not an option, or a value given twice, is rejected.
  * Values are stored in the order of the options, whatever order they were
    sent in.
* **Storage:** a `text[]` column. A row holding `null`, such as a record
  created before the field was added, is read as `[]`.
* **Form:** a group of checkboxes, one per option, under the field's label.
* **Out of scope:** a minimum or maximum number of choices.

### Consequences

* Good, because every option is visible and each is a plain checkbox for
  keyboards and screen readers.
* Good, because the column type says exactly what it holds, works in PGlite,
  and can be indexed for V2's filters.
* Bad, because a long list of options takes up space on the form; a compact
  dropdown could be added later as a display option.

## Pros and Cons of the Options

### text[] column

* Good, because native to PostgreSQL, precise, and indexable.
* Bad, because the startup table check must recognise array columns.

### jsonb column

* Good, because it could hold any shape.
* Bad, because the column says less about what it holds.

### Group of checkboxes

* Good, because all options are visible and accessible.
* Bad, because long lists are tall.

### Multi-select dropdown

* Good, because compact for long lists.
* Bad, because harder to use with a keyboard or screen reader.

## More Information

Decided during V1-10, when the owner asked for multiple choice to be folded
into the story. Named in ADR-0067.
