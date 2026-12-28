---
status: accepted
date: 2026-12-28
decision-makers: Project owner (Solution Architect)
---

# Fill in names from labels, check forms before sending, and confirm every delete

## Context and Problem Statement

The schema editor creates objects and fields and deletes them. Names must
follow the schema format's rules, which people should not have to learn
first, and deleting drops data for good (ADR-0054). How do the forms and the
deletes work?

## Decision Drivers

* No manual JSON, and no need to know the name rules up front.
* Mistakes shown at the input, before anything is sent.
* Hard to delete something by accident.

## Considered Options

* Confirm every delete; deleting an object also needs its name typed
* One confirmation dialog for both, with nothing to type

## Decision Outcome

Chosen option: "confirm every delete; deleting an object also needs its name
typed".

* **New object form:** an object label and name, and a row per field (label,
  name, type, required). Rows can be added and removed; the form starts with
  one. Each name is filled in from its label (`Purchase order` becomes
  `purchase_order`) until it is edited by hand.
* **Adding a field:** a form on the object's page with the same inputs.
* **Checking:** the forms run the shared validator, the same one the server
  uses, before sending. Problems appear next to their inputs, and focus moves
  to the first one. Problems the server finds are shown the same way.
* **Deleting a field:** a dialog says the field and its values are deleted for
  good. An object's last field can't be deleted; the page says to delete the
  object instead.
* **Deleting an object:** the same dialog, and the Delete button stays
  disabled until the object's name is typed.

### Consequences

* Good, because nobody writes JSON or needs to know the name rules.
* Good, because an object is very hard to delete by accident.
* Bad, because deleting an object takes a few more keystrokes.

## Pros and Cons of the Options

### Confirm, with the name typed for objects

* Good, because the most destructive action has the strongest guard.
* Bad, because it is slower.

### One confirmation for both

* Good, because it is quicker.
* Bad, because an object and all its records could go with two clicks.

## More Information

Decided in the V1-09 design proposal, decision D4.
