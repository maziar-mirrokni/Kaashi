# Database

Kaashi stores records in PostgreSQL, one table per object. It creates and
updates the tables itself from the [object schemas](schema-format.md) when the
server starts.

## Which database

| `DATABASE_URL` | Database |
|---|---|
| Not set | [PGlite](https://pglite.dev/): Postgres compiled to WebAssembly, running inside the server process. Data is kept in the git-ignored `.data/pglite` folder at the repo root. No database server or Docker is needed. |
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

Field columns are always nullable. Required fields are enforced by the
[record API](api.md#sending-a-record), not by the database, so a field can be
added, or made required, on an object that already has records. Existing
records then have `null` in that field until they are next saved, and saving
them requires a value.

## When the server starts

The server compares every schema with its table, in one transaction:

| Change since the table was created | What happens |
|---|---|
| New object | Its table is created. |
| New field, optional or required | Its column is added. Existing records have `null` in it. |
| Field made required, or no longer required | Nothing: required is enforced by the API. |
| Field removed from the schema | The column is kept with its data, and a warning is logged. The API no longer returns it. |
| Object removed (its schema file deleted) | The table is kept with its data, and a warning is logged. |
| Field type changed | **The server does not start.** It lists every such conflict, and the database is left unchanged. |

Data is never deleted automatically. To change a field's type, either give the
field a new name or change the table by hand.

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
- [`apps/server/src/records/postgres-store.ts`](../apps/server/src/records/postgres-store.ts):
  the record store used by the API.
