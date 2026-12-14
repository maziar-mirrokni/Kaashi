---
status: accepted
date: 2026-12-13
decision-makers: Project owner (Solution Architect)
---

# Keep the public demo open until login arrives

## Context and Problem Statement

From V1-07, Kaashi runs at a public URL, but login only arrives with V1-14.
Until then anyone can create, change and delete the demo's records. Is that
acceptable, or does V1-07 need protection?

## Decision Drivers

* Keep V1-07 to its scope: continuous deployment.
* Limit damage and cost from misuse.
* Be honest with visitors about the state of the demo.

## Considered Options

* Accept and document it until V1-14 and the security story
* Add rate limiting or a nightly data reset now

## Decision Outcome

Chosen option: "accept and document it". The free-tier limits bound the
damage: Neon's 1 GB of storage, and at most one Cloud Run instance with a
budget alert. The README and `docs/deployment.md` say that the demo is open,
that its data can be emptied at any time, and that nothing real should be
entered.

### Consequences

* Good, because V1-07 stays small.
* Bad, because the demo data can be vandalised until V1-14; emptying it is
  one SQL statement and a redeploy.

## Pros and Cons of the Options

### Accept and document

* Good, because it adds no code that the security story would redo.

### Rate limiting or nightly reset now

* Good, because it reduces abuse sooner.
* Bad, because it is scope creep for this story.

## More Information

Decided in the V1-07 design proposal, decision D5. To be revisited by V1-14
(authentication) and the security hardening story.
