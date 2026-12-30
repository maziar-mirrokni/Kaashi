# Database

Kaashi stores records in PostgreSQL, one table per object. It creates and
updates the tables itself from the [object schemas](schema-format.md) when the
server starts.

## Which database

| `DATABASE_URL` | Database |
|---|---|
| Not set | [PGlite](https://pglite.dev/): Postgres compiled to WebAssembly, running inside the server process. Data is kept in the git-ignored `.data/pglite` folder at the repo root, or in the folder `PGLITE_DIR` names (the end-to-end tests use `.data/e2e`). No database server or Docker is needed. |
| Set, for example `postgres://user:password@host:5432/kaashi` | A PostgreSQL server. |

`docker compose up` (see the README) runs a PostgreSQL container and sets
`DATABASE_URL` for the app; its data is kept in the `db-data` Docker volume.

Both behave the same: PGlite is PostgreSQL. To start again with an empty local
database, stop the server and delete the `.data` folder.

## Tables

Each object has a table in the Postgres schema `data`, named after the object:
the object `vendor` is stored in `data.vendor`. Keeping object tables in their
own schema means an object name can never clash with a table Kaashi adds for
itself later.

| Column | Type |
|---|---|
| `id` | `uuid`, primary key |
| `created_at`, `updated_at` | `timestamptz`, not null |
| a `text` field | `text` |
| a `number` field | `double precision` |
| a `boolean` field | `boolean` |
| a `date` field | `date` |
| a `choice` field | `text`, holding the option's value; the record API checks it against the options |
| a `multi_choice` field | `text[]`, holding the chosen options' values in the options' order |

Field columns are always nullable. Required fields are enforced by the
[record API](api.md#sending-a-record), not by the database, so a field can be
added, or made required, on an object that already has records. Existing
records then have `null` in that field until they are next saved, and saving
them requires a value. A `boolean` column holding `null` is read as `false`, and a `multi_choice`
column holding `null` as `[]`.

## Object schemas

Kaashi keeps each object's [schema](schema-format.md) as a row in
`kaashi.object_schemas`, in its own Postgres schema `kaashi`, apart from
the object tables:

| Column | Type |
|---|---|
| `name` | `text`, primary key: the object's name |
| `document` | `jsonb`: the schema document, as the schema API returns it |
| `created_at`, `updated_at` | `timestamptz` |

The server creates the `kaashi` and `data` schemas and this table when they
are missing.

## Changing objects through the schema API

Each change through the [schema API](api.md#schema-api) updates the schema
row and the object's table **in one transaction**, so they can never get out
of step, and takes effect at once:

| Change | Table |
|---|---|
| Object created | Its table is created. If an **empty** table with that name is left from an earlier object, it is replaced; if it still has records, the object is refused (`table-exists`). |
| Field added | Its column is added. Existing records have `null` in it. |
| Field deleted | Its column is **dropped, with its values**. |
| Object deleted | Its table is **dropped, with all its records**. |

Deleting is permanent: there is no undo. Changes are applied one at a time,
which assumes one server process; the deployed demo runs at most one instance.

## When the server starts

The server loads every stored schema. If one is invalid (only a hand edit of
the database can cause this), **the server does not start**, and it lists the
problems. It then compares every schema with its table, in one transaction.
Through the API these always match; the rules below cover tables changed by
hand:

| Change since the table was created | What happens |
|---|---|
| New object | Its table is created. |
| New field, optional or required | Its column is added. Existing records have `null` in it. |
| Field made required, or no longer required | Nothing: required is enforced by the API. |
| Field removed from the schema | The column is kept with its data, and a warning is logged. The API no longer returns it. |
| Object removed (its schema row deleted by hand) | The table is kept with its data, and a warning is logged. |
| Field type changed | **The server does not start.** It lists every such conflict, and the database is left unchanged. |

Startup never deletes data. To change a field's type, delete the field and
add it again with the new type (its values are lost), or add a field with a
new name.

## Tests

Database tests run against PGlite. When `TEST_DATABASE_URL` points to a
PostgreSQL server, they also run against it; CI does this with a PostgreSQL
service container. The URL needs a user that may create databases: each test
file creates its own database and drops it afterwards.

## Implementation

- [`apps/server/src/db/database.ts`](../apps/server/src/db/database.ts): opens
  PGlite or PostgreSQL behind one small `Database` interface.
- [`apps/server/src/db/sync.ts`](../apps/server/src/db/sync.ts): creates and
  updates the tables at startup.
- [`apps/server/src/schema/postgres-store.ts`](../apps/server/src/schema/postgres-store.ts):
  keeps the schemas in `kaashi.object_schemas`, and changes a table with each
  schema change.
- [`apps/server/src/records/postgres-store.ts`](../apps/server/src/records/postgres-store.ts):
  the record store used by the API.
