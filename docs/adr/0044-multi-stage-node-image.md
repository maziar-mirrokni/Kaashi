---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# Build the app image in stages from the official Node 22 image

## Context and Problem Statement

The app needs a container image (ADR-0042). How is it built?

## Decision Drivers

* A small image without build tools or development dependencies.
* Do not run as root.
* Reproducible builds.

## Considered Options

* A multi-stage build on the official `node:22-alpine` image, pinned by digest
* A single-stage image that installs everything and builds in place

## Decision Outcome

Chosen option: "a multi-stage build".

* The build stage runs `npm ci` and `npm run build`.
* The runtime stage installs production dependencies only and copies the
  built `dist` folders and `schemas/`.
* It runs as the non-root `node` user, listens on `0.0.0.0:3000`, and has a
  health check on `/api/health`.
* The base image is pinned by digest, like the CI actions and images.
* `.dockerignore` keeps `node_modules`, `.data`, `.env` and `.git` out of the
  build.

### Consequences

* Good, because the image holds only what the app needs to run.
* Good, because a compromised app process has no root rights in the container.
* Bad, because the digest must be updated by hand to pick up Node security
  fixes.

## Pros and Cons of the Options

### Multi-stage

* Good, because the runtime image is small and contains no build tools.

### Single stage

* Good, because the Dockerfile is shorter.
* Bad, because the image carries development dependencies and sources.

## More Information

Decided in the V1-06 design proposal, decision D3. See `Dockerfile`.
