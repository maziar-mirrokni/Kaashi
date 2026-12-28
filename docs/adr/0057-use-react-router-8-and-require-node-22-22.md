---
status: accepted
date: 2026-12-28
decision-makers: Project owner (Solution Architect)
---

# Use React Router 8 for the pages, and require Node 22.22 or later

## Context and Problem Statement

The schema editor has several pages: the list of objects, the new object
form, and each object's page. How does the app move between them, so that
pages can be linked to and the browser's Back button works?

## Decision Drivers

* Every page has its own address, for links, bookmarks and Back.
* A well-known, maintained router.
* Works with the Node version Kaashi requires.

## Considered Options

* React Router 8
* React Router 7
* No router: switch pages with React state

## Decision Outcome

Chosen option: "React Router 8". The pages are:

* `/objects`: the list of objects (`/` redirects here)
* `/objects/new`: the new object form
* `/objects/{name}`: an object's fields, with adding and deleting

Any other address shows a "Page not found" page. The server already returns
the web app for page addresses (ADR-0042).

React Router 8 requires Node 22.22 or later. CI and the Docker image already
used Node 22.24, so the owner upgraded the development machine and the repo's
minimum Node version (`engines` in `package.json`) was raised from 22.13 to
22.22. This replaces the minimum version recorded in ADR-0007; the rest of
ADR-0007 stands.

### Consequences

* Good, because every page can be linked to and Back works.
* Good, because the current major version, with no upgrade waiting.
* Bad, because anyone running Kaashi without Docker needs Node 22.22 or later.
* Neutral, because it also allows jsdom 30 for the web tests, left for a
  separate change.

## Pros and Cons of the Options

### React Router 8

* Good, because it is the current version.
* Bad, because it needs Node 22.22 or later.

### React Router 7

* Good, because it ran on the Node version installed at the time (22.14).
* Bad, because an upgrade to version 8 would follow later.

### No router

* Good, because there is no dependency.
* Bad, because pages could not be linked to or bookmarked, and Back would
  leave the app.

## More Information

Decided in the V1-09 design proposal, decision D2; the owner chose version 8
over the proposed version 7 and upgraded Node for it.
