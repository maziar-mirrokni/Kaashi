---
status: accepted
date: 2026-11-30
decision-makers: Project owner (Solution Architect)
---

# Reserve names starting with an underscore for future system fields

## Context and Problem Statement

Records are flat (ADR-0027), so system fields and schema fields share one
namespace. Later stories may add system fields such as a workflow status or
the user who created a record. If such a field takes a name a schema already
uses, that schema breaks. How are future system fields kept from clashing?

## Decision Drivers

* Adding a system field must never break an existing schema.
* Prefer a rule that already holds over a new one.

## Considered Options

* Reserve the `_` prefix (`_status`, `_created_by`)
* Reserve the `sys_` prefix (`sys_status`, `sys_created_by`)
* Reserve each system field's name when it is added

## Decision Outcome

Chosen option: "reserve the `_` prefix", because names must already start
with a letter (ADR-0017), so no schema can contain such a name today and no
new validation rule is needed. The reservation is stated in
`docs/schema-format.md`.

The existing system fields `id`, `created_at` and `updated_at` keep their
names.

### Consequences

* Good, because future system fields can never clash with schema fields.
* Neutral, because the existing system fields do not follow the prefix.
* Bad, because `_status` is terser and less self-explanatory than
  `sys_status`.

## Pros and Cons of the Options

### `_` prefix

* Good, because it is already guaranteed by the name rules.
* Bad, because the underscore convention is less obvious to non-developers.

### `sys_` prefix

* Good, because `sys_status` says plainly that it is a system field.
* Bad, because `sys_notes` is a valid field name today, so it needs a new
  validation rule.

### Reserve names one by one

* Good, because nothing is reserved until needed.
* Bad, because reserving a name later breaks any schema that already uses it.

## More Information

Decided in the V1-04 design proposal, as a follow-up to decision D4.
