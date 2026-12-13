---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# Serve the built web app from the API server

## Context and Problem Statement

In development, Vite serves the web app on port 5173 and proxies `/api` to the
server. A packaged app needs something to serve the built web app. What
serves it?

## Decision Drivers

* As few moving parts as possible, for the one-command run and for deployment.
* No cross-origin (CORS) configuration.
* Development stays as it is.

## Considered Options

* The Fastify server serves the built files on the API's port
* A separate web server container (nginx) for the web app, proxying `/api`

## Decision Outcome

Chosen option: "the Fastify server serves the built files", with
`@fastify/static`. When `apps/web/dist` exists, the server serves it next to
the API on one port: `/api/*` is the API, files are served as they are, and
other page addresses get `index.html` so the web app can route them.

The owner asked whether the nginx alternative would make the project stronger
as a portfolio piece; the answer recorded here is that one container on one
origin is the better-justified design, and the reasoning is the point.

### Consequences

* Good, because one container serves everything on one origin, so there is
  no CORS configuration and one thing to deploy.
* Good, because `npm run build && npm start` also runs the complete app.
* Bad, because the Node server also serves static files, which a dedicated
  web server or CDN does more efficiently; at Kaashi's scale this does not
  matter, and a CDN can be put in front later.

## Pros and Cons of the Options

### Fastify serves the web app

* Good, because it is the simplest setup that works.
* Bad, because static serving shares the API's process.

### Separate nginx container

* Good, because it is a common production pattern and shows reverse-proxy
  configuration.
* Bad, because it adds a third container, proxy configuration, and two
  things to deploy, without changing what Kaashi does.

## More Information

Decided in the V1-06 design proposal, decision D2. Implemented in
`apps/server/src/web.ts`.
