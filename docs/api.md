# Record API

Kaashi generates a REST API for every object defined in `schemas/` (see the
[object schema format](schema-format.md)). No code is written per object: one
set of routes serves them all and checks each request against the object's
schema.

Records are stored in PostgreSQL, one table per object; see
[Database](database.md).

## Endpoints

`{object}` is an object name, such as `vendor`; `{id}` is a record id.

| Method and path | Action | Success |
|---|---|---|
| `GET /api/data/{object}` | List the object's records, oldest first | `200` with `{ "items": [ … ] }` |
| `POST /api/data/{object}` | Create a record | `201` with the record and a `Location` header |
| `GET /api/data/{object}/{id}` | Read a record | `200` with the record |
| `PUT /api/data/{object}/{id}` | Replace a record | `200` with the record |
| `DELETE /api/data/{object}/{id}` | Delete a record | `204` with no body |

Request bodies are JSON (`Content-Type: application/json`).

## Records

A record is a flat JSON object: the system fields, then every field of the
schema in schema order. A field without a value is `null`; every field is
always present.

```json
{
  "id": "01a22fa8-b8bd-72c4-bae2-ec1633ab1391",
  "created_at": "2026-11-30T14:03:12.481Z",
  "updated_at": "2026-11-30T14:03:12.481Z",
  "name": "Acme Supplies",
  "contact_email": null,
  "rating": 4.5,
  "is_active": true,
  "since": null
}
```

| System field | Value |
|---|---|
| `id` | A UUID version 7, assigned on create. Version 7 ids sort in the order records were created. |
| `created_at` | When the record was created: ISO 8601 in UTC. |
| `updated_at` | When the record was last replaced: ISO 8601 in UTC. |

The list response wraps the records in an `items` property, so that later
versions can add properties such as a total count without changing the shape.

## Sending a record

`POST` and `PUT` take the record's field values:

```json
{ "name": "Acme Supplies", "rating": 4.5, "is_active": true }
```

| Field type | Accepted value |
|---|---|
| `text` | A string. |
| `number` | A number. |
| `boolean` | `true` or `false`. |
| `date` | A string `YYYY-MM-DD` that is a real calendar date. `2026-02-30` is rejected. |

- A required field must be present and not `null`. Required text must not be
  blank.
- An optional field may be left out or sent as `null`; it is stored as
  `null`.
- `PUT` replaces the whole record: an optional field left out becomes `null`.
  `PUT` does not create records; an unknown id returns `404`.
- Properties the schema does not define are rejected.
- System fields in the body are ignored, so a record read from the API can be
  changed and sent back as it is.
- Values are stored exactly as sent. Text is not trimmed.

## Errors

Errors are returned as [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
problem details, with `Content-Type: application/problem+json`:

```json
{
  "type": "https://kaashi.dev/problems/validation-failed",
  "title": "Validation failed",
  "status": 400,
  "detail": "The Vendor record has 2 problems.",
  "issues": [
    { "path": "name", "message": "is required" },
    { "path": "since", "message": "expected a date as YYYY-MM-DD, got the string \"2026-02-30\"" }
  ]
}
```

`type` identifies the kind of problem. It is an identifier only; the URL need
not lead to a page.

| `type` | Status | When |
|---|---|---|
| `https://kaashi.dev/problems/validation-failed` | `400` | The record breaks the schema. `issues` lists every problem, each with the field's name as `path` (empty for the whole body). |
| `https://kaashi.dev/problems/unknown-object` | `404` | No schema defines the object. |
| `https://kaashi.dev/problems/record-not-found` | `404` | The object has no record with this id. |
| `about:blank` | any | Any other error, such as malformed JSON (`400`) or an unknown route (`404`). `title` is the standard HTTP status text. Server errors (`500`) carry no details. |

## Health

`GET /api/health` returns `200` with the build being run:

```json
{ "status": "ok", "version": "0895ca6b2f4e…" }
```

`version` is the commit hash for a deployed app, set by the image's
`KAASHI_VERSION` build argument, and `dev` otherwise. Docker and the
deployment checks use this endpoint (see [Deployment](deployment.md)).

## Implementation

- [`apps/server/src/records/`](../apps/server/src/records/): the routes and
  the record stores (PostgreSQL, and an in-memory one used by tests).
- [`apps/server/src/problems.ts`](../apps/server/src/problems.ts): the problem
  responses.
- [`packages/shared/src/records/`](../packages/shared/src/records/): the
  record types and `validateRecord()`, which also runs in the browser.
