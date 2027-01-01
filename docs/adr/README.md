# Architecture decision records

Design decisions for Kaashi, in the [MADR](https://adr.github.io/madr/) format.
To add one, copy [0000-template.md](0000-template.md) to the next number.
ADRs are never renumbered or deleted; a changed decision gets a new ADR that
supersedes the old one.

| ADR | Decision | Status | Story |
|---|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions as MADR files in docs/adr | Accepted | V1-01 |
| [0002](0002-use-typescript-for-backend-and-frontend.md) | Use TypeScript for both the backend and the frontend | Accepted | V1-01 |
| [0003](0003-monorepo-with-npm-workspaces.md) | Organise the code as a monorepo with npm workspaces | Accepted | V1-01 |
| [0004](0004-use-fastify-for-the-backend.md) | Use Fastify as the backend web framework | Accepted | V1-01 |
| [0005](0005-use-react-with-vite-for-the-frontend.md) | Use React with Vite for the frontend; choose a component library later | Accepted; library chosen in 0056 | V1-01 |
| [0006](0006-use-vitest-for-unit-and-api-tests.md) | Use Vitest for unit and API tests; choose the end-to-end tool in V1-09 | Accepted | V1-01 |
| [0007](0007-node-22-runtime-and-development-setup.md) | Run on Node 22 with ES modules; start both apps with one dev command | Accepted; minimum version raised by 0057 | V1-01 |
| [0008](0008-git-repository-and-branching.md) | Host the code in a public GitHub repo; one branch per story | Accepted | V1-01 |
| [0009](0009-use-github-actions-for-ci.md) | Use GitHub Actions for continuous integration | Accepted | V1-02 |
| [0010](0010-use-biome-for-linting-and-formatting.md) | Use Biome for linting and formatting | Accepted | V1-02 |
| [0011](0011-ci-pipeline-single-workflow-and-job.md) | Run CI as one workflow with one job on every push and pull request | Accepted | V1-02 |
| [0012](0012-use-lf-line-endings.md) | Use LF line endings in the repository and in working copies | Accepted | V1-02 |
| [0013](0013-protect-main-with-a-ruleset.md) | Protect main with a branch ruleset and squash-only merging | Accepted | V1-02 |
| [0014](0014-local-checks-with-npm-scripts.md) | Run checks locally with npm scripts and editor support, without git hooks | Accepted | V1-02 |
| [0015](0015-show-ci-status-badge-in-readme.md) | Show the CI status badge in the README | Accepted | V1-02 |
| [0016](0016-one-schema-file-per-object.md) | Define each object in its own schema file | Superseded by [0051](0051-store-object-schemas-in-the-database.md) | V1-03 |
| [0017](0017-object-and-field-schema-shape.md) | Shape of object and field schemas | Accepted | V1-03 |
| [0018](0018-initial-field-types.md) | Start with four field types and add more when stories need them | Accepted | V1-03 |
| [0019](0019-use-zod-to-validate-schemas.md) | Use Zod to validate the schema format | Accepted | V1-03 |
| [0020](0020-schema-code-location.md) | Put schema validation in the shared package and file loading in the server | Accepted | V1-03 |
| [0021](0021-compile-shared-package-with-source-condition.md) | Compile the shared package, and use its source in development | Accepted | V1-03 |
| [0022](0022-report-every-schema-problem.md) | Report every schema problem at once, with its location | Accepted | V1-03 |
| [0023](0023-document-the-schema-format.md) | Document the schema format in a spec file, and defer a published JSON Schema | Accepted | V1-03 |
| [0024](0024-load-all-schemas-at-startup-and-fail-fast.md) | Load every schema at startup and refuse to start if any is invalid | Superseded by [0051](0051-store-object-schemas-in-the-database.md) | V1-04 |
| [0025](0025-record-api-urls-under-api-data.md) | Serve records under /api/data/{object} | Accepted | V1-04 |
| [0026](0026-one-set-of-routes-for-all-objects.md) | Serve every object from one set of routes that looks up the schema per request | Accepted | V1-04 |
| [0027](0027-flat-record-shape-and-list-envelope.md) | Return flat records with every field, and lists in an items envelope | Accepted | V1-04 |
| [0028](0028-reserve-underscore-prefix-for-system-fields.md) | Reserve names starting with an underscore for future system fields | Accepted | V1-04 |
| [0029](0029-uuid-v7-ids-and-iso-timestamps.md) | Identify records with UUID v7 and timestamp them in ISO 8601 UTC | Accepted | V1-04 |
| [0030](0030-use-uuid-package-for-v7-ids.md) | Generate UUID v7 ids with the uuid package | Accepted | V1-04 |
| [0031](0031-record-request-body-rules.md) | Rules for record values in create and replace requests | Accepted; boolean rules superseded by 0062 | V1-04 |
| [0032](0032-shared-record-validator.md) | Validate records with a shared validator instead of Fastify's JSON Schema validation | Accepted | V1-04 |
| [0033](0033-errors-as-rfc-9457-problem-details.md) | Return errors as RFC 9457 problem details | Accepted | V1-04 |
| [0034](0034-record-store-interface.md) | Keep records behind a RecordStore interface, in memory for now | Accepted | V1-04 |
| [0035](0035-use-postgresql.md) | Use PostgreSQL as the database | Accepted | V1-05 |
| [0036](0036-pglite-unless-database-url-is-set.md) | Run PGlite locally and in tests unless DATABASE_URL is set | Accepted | V1-05 |
| [0037](0037-plain-sql-without-an-orm.md) | Access the database with plain parameterised SQL, without an ORM or query builder | Accepted | V1-05 |
| [0038](0038-one-table-per-object-in-a-data-schema.md) | Store each object in its own table, in a Postgres schema named data | Accepted | V1-05 |
| [0039](0039-enforce-required-fields-in-the-api-only.md) | Enforce required fields in the API only, with nullable columns | Accepted | V1-05 |
| [0040](0040-update-tables-at-startup.md) | Create and extend tables at startup, never drop data, and refuse type changes | Accepted | V1-05 |
| [0041](0041-one-command-run-with-docker-compose.md) | Run Kaashi and its database with Docker Compose | Accepted | V1-06 |
| [0042](0042-api-server-serves-the-web-app.md) | Serve the built web app from the API server | Accepted | V1-06 |
| [0043](0043-multi-stage-node-image.md) | Build the app image in stages from the official Node 22 image | Accepted | V1-06 |
| [0044](0044-compose-database-settings.md) | PostgreSQL in Compose: a named volume, no published port, and a local-only default password | Accepted | V1-06 |
| [0045](0045-ci-runs-the-docker-stack.md) | Run the Docker stack and a smoke test in CI, as a required check | Accepted | V1-06 |
| [0046](0046-host-on-cloud-run-with-neon.md) | Host the demo on Google Cloud Run, with its database on Neon | Accepted | V1-07 |
| [0047](0047-deploy-job-gated-on-ci-and-docker.md) | Deploy from a GitHub Actions job that runs after both checks pass | Accepted | V1-07 |
| [0048](0048-check-each-revision-before-it-takes-traffic.md) | Check each new version before it takes traffic | Accepted | V1-07 |
| [0049](0049-database-url-in-secret-manager.md) | Keep the deployed database URL in Google Secret Manager | Accepted | V1-07 |
| [0050](0050-open-demo-until-login.md) | Keep the public demo open until login arrives | Accepted | V1-07 |
| [0051](0051-store-object-schemas-in-the-database.md) | Store object schemas in the database only | Accepted | V1-08 |
| [0052](0052-one-row-per-object-schema-as-jsonb.md) | Keep each object's schema as one JSONB row in a kaashi schema | Accepted | V1-08 |
| [0053](0053-schema-api-under-api-schemas.md) | Serve the schema API under /api/schemas, with fields as a sub-resource | Accepted | V1-08 |
| [0054](0054-deleting-an-object-or-field-drops-its-data.md) | Deleting an object or a field drops its table or column | Accepted | V1-08 |
| [0055](0055-apply-schema-changes-at-once-in-one-transaction.md) | Apply each schema change at once, in one transaction | Accepted | V1-08 |
| [0056](0056-use-mui-as-the-component-library.md) | Use MUI as the UI component library | Accepted | V1-09 |
| [0057](0057-use-react-router-8-and-require-node-22-22.md) | Use React Router 8 for the pages, and require Node 22.22 or later | Accepted | V1-09 |
| [0058](0058-use-tanstack-query-for-api-calls.md) | Use TanStack Query for calls to the API | Accepted | V1-09 |
| [0059](0059-schema-editor-forms-and-delete-confirmation.md) | Fill in names from labels, check forms before sending, and confirm every delete | Accepted | V1-09 |
| [0060](0060-end-to-end-tests-with-playwright-in-ci.md) | Test the UI end to end with Playwright, in the CI job | Accepted | V1-09 |
| [0061](0061-record-forms-under-data.md) | Serve record forms under /data, apart from the schema editor | Accepted | V1-10 |
| [0062](0062-booleans-are-checkboxes.md) | Booleans are checkboxes: never empty, and required means checked | Accepted | V1-10 |
| [0063](0063-choice-field-type.md) | Add a choice field type, with a stored value and a label for each option | Accepted | V1-10 |
| [0064](0064-one-input-per-field-type.md) | Render one input per field type, from a single table | Accepted | V1-10 |
| [0065](0065-form-checks-and-required-on-edit.md) | Check forms with record rules then form rules, and decide "required on edit" in one place | Accepted | V1-10 |
| [0066](0066-save-replaces-the-record-and-warn-on-leaving.md) | Saving replaces the whole record; warn before leaving unsaved changes | Accepted | V1-10 |
| [0067](0067-name-the-option-types-choice-and-multi-choice.md) | Name the option field types choice and multi_choice | Accepted | V1-10 |
| [0068](0068-multiple-choice-field-type.md) | Add a multiple-choice field type: an array of option values, never empty | Accepted | V1-10 |
