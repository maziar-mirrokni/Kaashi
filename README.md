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

Early development. Objects are defined in the
[object schema format](docs/schema-format.md), and the backend generates a
[REST API](docs/api.md) for every object in `schemas/`: create, list, read,
replace and delete records, with validation against the schema. Records are
stored in PostgreSQL, in a table per object that Kaashi creates itself. The
web app is still a placeholder page.

Progress is tracked story by story in [BACKLOG.md](BACKLOG.md):

- **V1: MVP.** A working platform that defines a data model, generates an API
  and UI for it, runs a status workflow, and demonstrates the procurement app
  end to end.
- **V2: Enterprise features.** Roles and permissions, audit trail, API
  documentation and governance, visual builders, and more.

## Running Kaashi

You need [Node.js](https://nodejs.org/) 22.13 or later (22.x).

```sh
git clone https://github.com/maziar-mirrokni/Kaashi.git
cd Kaashi
npm install
npm run dev
```

Then open <http://localhost:5173>. The page shows "API status: Connected"
when the backend is running. The API itself listens on
<http://127.0.0.1:3000>; try <http://127.0.0.1:3000/api/health>, or list
vendors at <http://127.0.0.1:3000/api/data/vendor> (empty until you create
one). To create a vendor:

```sh
curl -X POST http://127.0.0.1:3000/api/data/vendor \
  -H "Content-Type: application/json" \
  -d '{"name": "Acme Supplies", "is_active": true}'
```

The server loads every schema in `schemas/` when it starts, and does not start
if any schema is invalid. It then creates or updates a database table for each
object (see [Database](docs/database.md)).

No database server is needed: without `DATABASE_URL`, Kaashi runs
[PGlite](https://pglite.dev/), an in-process build of PostgreSQL, and keeps
its data in the `.data` folder. Delete that folder to start again with an
empty database. To use a PostgreSQL server instead, set `DATABASE_URL`.

Configuration is optional. To change the defaults, copy `.env.example` to
`.env` and edit it.

| Task | Command |
|---|---|
| Run the tests | `npm test` |
| Lint | `npm run lint` |
| Format the code | `npm run format` |
| Run every check CI runs | `npm run check` |
| Type-check | `npm run typecheck` |
| Build | `npm run build` |
| Start the built backend | `npm start` |

A one-command run that needs no local Node install is planned (V1-06).

### Project layout

| Folder | Contents |
|---|---|
| `apps/server` | Backend API (Fastify, TypeScript) |
| `apps/web` | Web app (React, Vite, TypeScript) |
| `packages/shared` | Code shared by the backend and the web app: the schema format, record types and validation |
| `schemas` | Object schemas, one JSON file per object |
| `docs/schema-format.md` | Specification of the object schema format |
| `docs/api.md` | Reference for the generated record API |
| `docs/database.md` | How records are stored, and how tables follow the schemas |
| `docs/adr` | Architecture decision records |

## Live demo

Not available yet. A public demo will be deployed automatically from `main`
once continuous deployment is set up.

## Design decisions

Architecture decisions are recorded in [docs/adr/](docs/adr/) in the
[MADR](https://adr.github.io/madr/) format.

## License

[MIT](LICENSE)
