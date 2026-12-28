---
status: accepted
date: 2026-12-28
decision-makers: Project owner (Solution Architect)
---

# Test the UI end to end with Playwright, in the CI job

## Context and Problem Statement

V1-09 needs end-to-end UI tests, and every UI story requires pages that are
keyboard-navigable with a label on every input. How are the UI tests run, and
how is accessibility checked?

## Decision Drivers

* Test the real app: the built web app, the server and a database.
* A fresh database for every run, never development data.
* Check accessibility automatically, not by hand.
* Run on every pull request without changing the required checks.

## Considered Options

* Playwright with Chromium, run in the CI job
* Cypress

## Decision Outcome

Chosen option: "Playwright with Chromium, run in the CI job".

* **The app under test:** `e2e/serve.mjs` starts the built server on port
  3100 with a database of its own. Locally that is a PGlite folder,
  `.data/e2e`, emptied before each run (the server's new `PGLITE_DIR`
  setting). In CI it is the job's PostgreSQL service.
* **The tests** (`e2e/`): create an object with three fields through the UI,
  add and delete a field, and delete the object; show problems before
  sending; and do the same with the keyboard only, pressing Tab to reach
  every control.
* **Accessibility:** axe (`@axe-core/playwright`) checks every page and dialog
  against WCAG 2.1 A and AA, which includes labelled inputs, in light and dark
  mode. Any violation fails the test, and a test proves the check fails for
  an unlabelled input.
* **Running them:** `npm run test:e2e` builds the app and runs the tests. In
  CI they are steps in the existing **CI** job, after the build, so the
  required checks on `main` stay the same. Traces of failed tests are kept as
  a build artifact for 7 days.

### Consequences

* Good, because each UI story's acceptance criteria are tested in a browser.
* Good, because accessibility problems fail CI; the first run caught too
  little contrast on dark mode's red buttons.
* Bad, because the CI job takes about a minute longer, including installing
  Chromium.
* Neutral, because only Chromium is tested.

## Pros and Cons of the Options

### Playwright

* Good, because it is fast and reliable, with axe integration and traces.
* Neutral, because it needs a browser download.

### Cypress

* Good, because it is equally capable, with a good interactive runner.
* Bad, because it is slower to run.

## More Information

Decided in the V1-09 design proposal, decision D5. `npm run check` does not
run these tests, because they need a browser; run `npm run test:e2e` as well.
