---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# Run Kaashi and its database with Docker Compose

## Context and Problem Statement

V1-06 asks for the app, including its database, to start with one command on
a clean machine, without installing the stack. How is Kaashi packaged for
that?

## Decision Drivers

* One command, and nothing to install but one tool.
* Run the production setup: the app with a real PostgreSQL server (ADR-0035).
* The packaging should be reusable for deployment (V1-07).

## Considered Options

* Docker Compose: an app container and a PostgreSQL container
* One container running the app with PGlite
* A dev container or Nix environment

## Decision Outcome

Chosen option: "Docker Compose", because `docker compose up --build` starts
the app and a real PostgreSQL server with only Docker installed, and the app
image is the artifact V1-07 can deploy.

### Consequences

* Good, because anyone with Docker can run Kaashi as it runs in production.
* Good, because the same image is built and tested in CI (ADR-0045).
* Bad, because Docker is a large tool to install for someone who only wants a
  look; the live demo (V1-07) covers that case.

## Pros and Cons of the Options

### Docker Compose

* Good, because it runs the real database setup with one command.
* Bad, because it needs Docker.

### One container with PGlite

* Good, because it is a single container with no database server.
* Bad, because it does not run the production setup, and V1-07 would need a
  different image.

### Dev container or Nix

* Good, because it gives a full development environment.
* Bad, because it targets development rather than running the app, and is
  heavier to set up.

## More Information

Decided in the V1-06 design proposal, decision D1. See `compose.yaml` and the
README.
