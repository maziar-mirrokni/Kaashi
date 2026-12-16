---
status: accepted
date: 2026-12-13
decision-makers: Project owner (Solution Architect)
---

# Host the demo on Google Cloud Run, with its database on Neon

## Context and Problem Statement

V1-07 deploys Kaashi to a public URL on every merge to `main`. The app is one
container image (ADR-0043) that needs a PostgreSQL database (ADR-0035). The
demo is a portfolio piece: it should cost nothing, keep its data, and respond
quickly when someone opens it after a quiet spell. Where does it run?

## Decision Drivers

* No cost at demo traffic, with a hard limit on what it can cost.
* The data survives indefinitely.
* A visitor waits seconds, not a minute, after the demo has been idle.
* Deploys from GitHub Actions without long-lived keys.

## Considered Options

* Google Cloud Run for the app, Neon for the database
* Render for both
* Render for the app, Neon for the database
* Fly.io

## Decision Outcome

Chosen option: "Cloud Run and Neon". Cloud Run runs the image in region
`us-east1`, the US-east region in Google's lowest price tier, where the free
allowance applies. Neon runs in AWS `us-east-1`, its nearest region. At most
one instance runs, and a budget alert emails the owner once spending reaches
half of 1 a month, in the billing account's currency.

### Consequences

* Good, because both have ongoing free allowances well above demo traffic,
  and Neon's free database doesn't expire.
* Good, because both scale to zero and wake quickly: a few seconds for Cloud
  Run, under a second for Neon.
* Good, because GitHub Actions signs in to Google Cloud with short-lived
  credentials (ADR-0047).
* Bad, because Google Cloud needs a billing account with a card, even for
  free-tier use.
* Bad, because the one-time setup is larger: a script and a guide
  (`docs/deployment.md`).
* Neutral, because the app and the database are with different providers,
  so database traffic crosses the public internet, with TLS.

## Pros and Cons of the Options

### Cloud Run and Neon

* Good, because it is free, keeps its data, and responds in seconds.
* Bad, because it needs a card and more setup.

### Render for both

* Good, because the setup is the simplest.
* Bad, because the free database expires after 30 days.
* Bad, because a free service sleeps after 15 minutes idle, and waking takes
  about a minute.

### Render and Neon

* Good, because it needs no card and the data is kept.
* Bad, because of the same one-minute wake-up.

### Fly.io

* Bad, because its free terms were unclear when this was decided: a new free
  plan was announced in November 2026 without details.

## More Information

Decided in the V1-07 design proposal, decision D1; the owner chose the region.
Free-tier terms as checked on 2026-12-13. See `docs/deployment.md`.
