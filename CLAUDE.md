# Kaashi — Instructions for Claude Code

Kaashi is a schema-driven low-code platform. The proof app is procurement
for a small company.

| File | Purpose |
|---|---|
| `README.md` | Public overview: what Kaashi is, how to run it, current status, and links to the live demo. |
| `BACKLOG.md` | Stories and their status. The single source of truth for progress. |
| `docs/adr/` | Architecture decision records (MADR format). |

## Roles

The project owner acts as Solution Architect and owns all design and domain
decisions. Claude Code provides implementation support only. Before
implementing anything that involves a design choice (data models, schema
formats, API contracts, libraries, architecture, UX flows), present the options
with a recommendation and wait for the owner's approval. Implementing a design
the owner has already approved needs no further sign-off.

- Start each story with a design proposal, before writing any code.
- When a choice has to be made during implementation without the owner, report
  it afterwards as an implementer's choice so the owner can review it.

## Decision records

- Record design decisions as architecture decision records (ADRs) in
  `docs/adr/`, using the MADR format.
- When a story is completed, write ADRs for the decisions in its approved
  design proposal: one ADR per decision, as MADR intends, with the options
  considered and the owner's choice.
- Name files with a sequential number and a short title, e.g.
  `docs/adr/0001-record-architecture-decisions.md`. Never renumber or delete
  an ADR; if a decision changes, write a new ADR that supersedes the old one.

## Engineering rules

- Every story ships with automated tests for its acceptance criteria.
- Work on one branch per story and open a pull request for it.
- Every pull request description links the story, lists the ADRs written, and
  shows the test evidence.
- CI must pass before a pull request is merged or a story is marked done.
- Write commit messages in the Conventional Commits format (`feat:`, `fix:`,
  `docs:`, `test:`, `chore:`, ...).
- Never commit secrets or credentials. Configuration comes from environment
  variables, documented in a committed `.env.example`.

## Backlog

Each story is a small, independently shippable unit of work, sized S, M, or L,
with explicit acceptance criteria and dependencies. Work stories in order
within an epic unless a dependency allows parallelizing.

- When starting a story, set its status to `[~]`.
- When a story is done, check its box (`[x]`), set **Completed** to the date,
  add a one-line outcome in **Notes**, write its ADRs, and update the progress
  table (Done, Remaining, Remaining by size, and the Last updated date). If the
  story changes what users see or how to run the app, update `README.md` too.
- Do not mark a story done unless every acceptance criterion is met and the
  app still runs. Once continuous deployment is set up (V1-07), the deployed
  demo must also still work.
- Keep design detail out of `BACKLOG.md`.

## Shortcuts

When the owner types this word on its own:

- **"status"**: give a short progress report from `BACKLOG.md`: for each epic,
  stories done and remaining (with sizes); any story in progress or blocked;
  the next stories that are ready to start (all dependencies done); and whether
  the repo has uncommitted or unpushed changes.

## Commands

Keep this section up to date as commands are added. Run all commands from the
repo root. Requires Node 22.22 or later (see `.nvmrc`).

| Task | Command |
|---|---|
| Install dependencies | `npm install` |
| Run in development (backend on port 3000, frontend on port 5173) | `npm run dev` |
| Run all tests | `npm test` |
| Run tests in watch mode | `npm run test:watch` |
| Run one workspace's tests | `npx vitest run --project server` (or `web`) |
| Run the end-to-end tests (builds first; port 3100, own database in `.data/e2e`) | `npm run test:e2e` |
| Run one end-to-end test file, without rebuilding | `npx playwright test e2e/<file>.spec.ts` |
| Install the browser for end-to-end tests (once) | `npx playwright install chromium` |
| Type-check all workspaces | `npm run typecheck` |
| Build all workspaces | `npm run build` |
| Start the built app (serves the API and the built web app) | `npm start` |
| Run the app and PostgreSQL in Docker | `docker compose up --build` |
| Smoke-test a running Docker stack | `scripts/smoke-test.sh` |
| Check a deployment, read-only (also works on the Docker stack) | `scripts/check-deployment.sh <url> [version]` |
| Lint (Biome rules and import order) | `npm run lint` |
| Check formatting | `npm run format:check` |
| Format and apply safe lint fixes | `npm run format` |
| Run everything CI runs, except the end-to-end tests | `npm run check` |

CI (`.github/workflows/ci.yml`) runs two jobs on every push and pull request:
**CI** (format check, lint, type check, tests, build, then the Playwright
end-to-end tests against the job's PostgreSQL) and **Docker**
(`docker compose up`, then `scripts/smoke-test.sh` and
`scripts/check-deployment.sh`). On pushes to `main`, a third job, **Deploy**,
then deploys to Google Cloud Run (see `docs/deployment.md`); it is not a
required check, because it runs after merging. `main` is protected:
changes arrive only through squash-merged pull requests with both checks
passing. Run `npm run check` before pushing; Docker is not installed on every
development machine, so the Docker job may be the only place the image is
built. Biome does not format Markdown files.

Layout: `apps/server` (Fastify API), `apps/web` (React, Vite and MUI: the
schema editor and record forms; pages in `src/pages`, the generated record
form in `src/records` (one input per field type in `FieldInput.tsx`), API
calls in `src/api.ts` and `src/queries.ts`), `e2e` (Playwright end-to-end tests, started by
`e2e/serve.mjs`; config in `playwright.config.ts`),
`packages/shared` (code shared by both), `docs/schema-format.md` (the schema
format spec; keep it in sync with `packages/shared/src/schema/`),
`docs/api.md` (the record and schema API reference; keep it in sync with
`apps/server/src/records/`, `apps/server/src/schema/` and
`packages/shared/src/records/`), `docs/database.md` (storage of schemas and
records, and table changes; keep it in sync with `apps/server/src/db/` and
`apps/server/src/schema/postgres-store.ts`), `docs/deployment.md` (the
deployment pipeline and its one-time setup; keep it in sync with the Deploy
job and `scripts/*cloud*.sh`), `docs/adr` (decision records). Object schemas
live in the database and are managed through the schema API; there are no
schema files. `Dockerfile` and `compose.yaml` package the app with
PostgreSQL; in production the server also serves the built web app
(`apps/web/dist`) on the API's port, while development keeps Vite on 5173.
Configuration comes from environment variables, optionally in a repo-root
`.env`; see `.env.example`.

The database is PostgreSQL. Without `DATABASE_URL`, the server runs PGlite
(in-process Postgres) with its data in the git-ignored `.data/` folder; delete
it to reset. Database tests use PGlite, and also a real PostgreSQL server when
`TEST_DATABASE_URL` is set, as CI does with a service container.

`@kaashi/shared` is consumed as TypeScript source in development and tests
(through the `@kaashi/source` export condition) and as compiled `dist/` by
`npm start`. `npm run build` builds it before the apps. A new workspace that
imports it needs the condition in its `tsconfig.json` (`customConditions`) and
Vite or Vitest config (`resolve.conditions`), and `--conditions=@kaashi/source`
when run with `tsx`.
