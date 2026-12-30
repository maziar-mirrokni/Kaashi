---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Render one input per field type, from a single table

## Context and Problem Statement

The record form is generated from the object's schema. Which input does each
field type get, and how do later field types add theirs?

## Decision Drivers

* Accessible, keyboard-friendly inputs with labels.
* Values are not changed or lost by the input itself.
* New field types (V1-12 status, V1-13 reference) slot in easily.

## Considered Options

* Plain inputs, with a text box for numbers and the browser's date input
* `type="number"` for numbers and MUI's date picker for dates

## Decision Outcome

Chosen option: "plain inputs, with a text box for numbers and the browser's
date input":

| Type | Input | Empty value |
|---|---|---|
| `text` | Text box | `null` |
| `number` | Text box with a numeric keyboard on phones, read and checked by the form | `null` |
| `date` | The browser's date input | `null` |
| `boolean` | Checkbox (ADR-0062) | `false` |
| `choice` | Dropdown (ADR-0063) | `null` |
| `multi_choice` | A group of checkboxes, one per option (ADR-0068) | `[]` |

The mapping is one table in `apps/web/src/records/FieldInput.tsx`; a new
field type adds a row. Required fields are marked in their labels.

### Consequences

* Good, because a number input can't change with the mouse wheel or drop
  what it can't read; the form says "Enter a number" instead.
* Good, because the date input needs no library and uses the user's date
  format.
* Bad, because the date input looks slightly different in each browser.
* Neutral, because numbers with a decimal comma ("12,5") are not accepted.

## Pros and Cons of the Options

### Text box and browser date input

* Good, because nothing typed is lost or changed.
* Bad, because the form reads numbers itself.

### Number input and MUI date picker

* Good, because a consistent look.
* Bad, because number inputs scroll and drop text, and the picker is an extra
  library.

## More Information

Decided in the V1-10 design proposal, decision D2.
