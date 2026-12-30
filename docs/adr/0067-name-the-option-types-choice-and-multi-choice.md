---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Name the option field types choice and multi_choice

## Context and Problem Statement

V1-10 adds two field types whose values come from a list of options the
schema's author defines: one where a record picks a single option
(ADR-0063), and one where it may pick several (ADR-0068). The single-option
type was first built as `enum`. What should the two types be called, in the
schema format and in the schema editor?

## Decision Drivers

* The people defining objects are not all developers.
* The names describe the question, not the input, so a choice can later be
  shown as radio buttons instead of a dropdown.
* The two names read as a pair.
* Renaming is free now: V1-10 is not merged, so no stored schema uses `enum`.

## Considered Options

* A: `choice` and `multi_choice`, shown as "Choice" and "Multiple choice"
* B: `single_select` and `multi_select`, shown as "Single select" and
  "Multi-select" (as in Airtable and Notion)
* C: `picklist` and `multi_picklist` (as in Salesforce)
* D: `enum` and `enum_list`

## Decision Outcome

Chosen option: "A: `choice` and `multi_choice`", because the names describe
what the person filling in the form does, in plain words, and still fit if
the input changes.

### Consequences

* Good, because the schema editor's type names need no explanation.
* Good, because the pair shows clearly that the two types share options.
* Neutral, because `enum` is renamed in the code, tests and docs before the
  first release that would have had it.

## Pros and Cons of the Options

### A: choice and multi_choice

* Good, because plain words, independent of the input shown.
* Bad, because "choice" is less familiar to developers than "enum".

### B: single_select and multi_select

* Good, because users of Airtable or Notion know them.
* Bad, because they name an input ("select"), which may change.

### C: picklist and multi_picklist

* Good, because Salesforce users know them.
* Bad, because "picklist" is jargon outside Salesforce.

### D: enum and enum_list

* Good, because it keeps the name already built.
* Bad, because "enum" is a developer term.

## More Information

Decided during V1-10, when the owner asked for multiple choice to be folded
into the story and for naming options.
