# Kaashi

[![CI](https://github.com/maziar-mirrokni/Kaashi/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/maziar-mirrokni/Kaashi/actions/workflows/ci.yml?query=branch%3Amain)

Kaashi is a schema-driven low-code platform. You describe your business
objects (their fields, types, relationships and workflow) and Kaashi generates
the API, the forms and the list views from that description, with no
hand-written code per object.

The proof app is **procurement for a small company**: vendors, items, purchase
requisitions and line items, with a requisition moving through an approval
workflow from Draft to Received.

## Status

Early development. Objects are created through a
[schema API](docs/api.md#schema-api), described in the
[object schema format](docs/schema-format.md), and the backend generates a
[REST API](docs/api.md) for every object: create, list, read, replace and
delete records, with validation against the schema. Schemas and records are
stored in PostgreSQL, in a table per object that Kaashi creates and changes
itself. The web app has a schema editor: it lists the objects, defines a new
object and its fields without any JSON, adds and deletes fields, and deletes
objects. Each object gets a form, generated from its schema, to create and
edit records: text, numbers, dates, checkboxes, choices (one option from a list
you define, such as Yes / No) and multiple choices (several options). A list of each object's records comes next.

Progress is tracked story by story in [BACKLOG.md](BACKLOG.md):

- **V1: MVP.** A working platform that defines a data model, generates an API
  and UI for it, runs a status workflow, and demonstrates the procurement app
  end to end.
- **V2: Enterprise features.** Roles and permissions, audit trail, API
  documentation and governance, visual builders, and more.

## Running Kaashi

### With Docker (one command)

You need only [Docker](https://docs.docker.com/get-docker/) with Docker
Compose.

```sh
git clone https://github.com/maziar-mirrokni/Kaashi.git
cd Kaashi
docker compose up --build
```

Then open <http://localhost:3000>. This starts the app and a PostgreSQL
database. Data is kept in a Docker volume across restarts. Stop with
`Ctrl+C` or `docker compose down`; `docker compose down -v` also deletes the
data. To use another port, set `PORT` in a `.env` file (see `.env.example`).

### For development

You need [Node.js](https://nodejs.org/) 22.22 or later (22.x).

```sh
git clone https://github.com/maziar-mirrokni/Kaashi.git
cd Kaashi
npm install
npm run dev
```

Then open <http://localhost:5173>. The header shows "API: Connected" when the
backend is running. The API itself listens on
<http://127.0.0.1:3000>; try <http://127.0.0.1:3000/api/health>.

A new database has no objects. Define one in the web app (**Objects**, then
**New object**), then add records with **New record** on the object's page.
Or use the API. For example, to define a vendor object,
then create a vendor:

```sh
curl -X POST http://127.0.0.1:3000/api/schemas \
  -H "Content-Type: application/json" \
  -d '{"formatVersion": 1, "name": "vendor", "fields": [
        {"name": "name", "type": "text", "required": true},
        {"name": "is_active", "type": "boolean"}]}'

curl -X POST http://127.0.0.1:3000/api/data/vendor \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme Supplies", "is_active": true}'
```

Kaashi creates a database table for each object, and changes it as fields are
added or deleted (see [Database](docs/database.md)). The vendors are then
listed at <http://127.0.0.1:3000/api/data/vendor>.

No database server is needed: without `DATABASE_URL`, Kaashi runs
[PGlite](https://pglite.dev/), an in-process build of PostgreSQL, and keeps
its data in the `.data` folder. Delete that folder to start again with an
empty database. To use a PostgreSQL server instead, set `DATABASE_URL`.

The end-to-end tests need Chromium, installed once with
`npx playwright install chromium`. They start their own server on port 3100,
with a database of their own, so they never touch your development data.

Configuration is optional. To change the defaults, copy `.env.example` to
`.env` and edit it.

| Task | Command |
|---|---|
| Run the tests | `npm test` |
| Run the end-to-end tests in a browser (builds the app first) | `npm run test:e2e` |
| Lint | `npm run lint` |
| Format the code | `npm run format` |
| Run every check CI runs, except the end-to-end tests | `npm run check` |
| Type-check | `npm run typecheck` |
| Build | `npm run build` |
| Start the built app (API and web app on port 3000) | `npm start` |
| Run with Docker | `docker compose up --build` |

### Project layout

| Path | Contents |
|---|---|
| `apps/server` | Backend API (Fastify, TypeScript); also serves the built web app |
| `apps/web` | Web app (React, Vite, TypeScript) |
| `packages/shared` | Code shared by the backend and the web app: the schema format, record types and validation |
| `docs/schema-format.md` | Specification of the object schema format |
| `docs/api.md` | Reference for the generated record API |
| `docs/database.md` | How schemas and records are stored, and how tables follow the schemas |
| `docs/deployment.md` | How every merge to `main` is deployed, and the one-time setup |
| `e2e` | End-to-end tests (Playwright), which run the built app in Chromium |
| `docs/adr` | Architecture decision records |
| `Dockerfile`, `compose.yaml` | The app image, and the one-command run with PostgreSQL |
| `scripts` | `smoke-test.sh` and `check-deployment.sh`, which CI runs against the Docker stack and deployments; the deployment and setup scripts |

## Live demo

**<https://kaashi-etnmeoegra-ue.a.run.app>**

Every merge to `main` is deployed there automatically, once all checks
pass (see [Deployment](docs/deployment.md)). The demo runs on free tiers, so
the first visit after a quiet spell takes a few seconds while it starts.

The demo has no login yet: anyone can add, change or delete its records, and
its data may be emptied at any time. Don't enter anything real.

## Design decisions

Architecture decisions are recorded in [docs/adr/](docs/adr/) in the
[MADR](https://adr.github.io/madr/) format.

## License

[MIT](LICENSE)
