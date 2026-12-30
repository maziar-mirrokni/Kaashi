---
status: accepted
date: 2026-12-29
decision-makers: Project owner (Solution Architect)
---

# Saving replaces the whole record; warn before leaving unsaved changes

## Context and Problem Statement

When an edited record is saved, what is sent, what happens if two people
edit it at once, and what if someone leaves the form with unsaved changes?

## Decision Drivers

* Work the record API already supports.
* Don't lose a user's typing by accident.

## Considered Options

* Replace the whole record; last save wins; warn on leaving
* The same, without the warning

## Decision Outcome

Chosen option: "replace the whole record; last save wins; warn on leaving":

* Saving sends every field with `PUT`, which replaces the record.
* If two people edit the same record, the later save overwrites the earlier
  one. Detecting that (optimistic locking with a version) would need an API
  change, left for later.
* Leaving a form with unsaved changes, through a link in the app, asks
  "Leave without saving?" with **Stay** and **Leave**. Closing or reloading
  the tab gets the browser's own warning.
* A new record opens on its own page after it is created; an edited one
  stays on the form and shows "Saved.".

### Consequences

* Good, because no API change is needed.
* Good, because typing is not lost to a stray click.
* Bad, because concurrent edits can overwrite each other silently.

## Pros and Cons of the Options

### With the warning

* Good, because it protects unsaved work.
* Bad, because one more dialog to handle.

### Without the warning

* Good, because simpler.
* Bad, because edits are easy to lose.

## More Information

Decided in the V1-10 design proposal, decision D4.
