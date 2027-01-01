# API

Kaashi's HTTP API has two parts:

- the **record API**, under `/api/data`, which Kaashi generates for every
  object: no code is written per object. One set of routes serves them all and
  checks each request against the object's [schema](schema-format.md);
- the **[schema API](#schema-api)**, under `/api/schemas`, which creates and
  deletes the objects and their fields.

Schemas and records are stored in PostgreSQL; see [Database](database.md).

## Record endpoints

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
| `choice` | The `value` of one of the field's [options](schema-format.md#options), such as `"needs_review"`. |
| `multi_choice` | An array of option values, such as `["it", "finance"]`. Each value at most once. |

- A required field must be present and not `null`. Required text must not be
  blank.
- An optional field may be left out or sent as `null`; it is stored as
  `null`.
- A `boolean` is a checkbox and is never empty: left out or `null`, it is
  stored and returned as `false`. A required `boolean` must be `true`.
- A `multi_choice` is never empty either: left out or `null`, it is stored
  and returned as `[]`. A required `multi_choice` needs at least one option.
  Values are stored in the order of the field's options, whatever order they
  were sent in.
- `PUT` replaces the whole record: an optional field left out becomes `null`
  (`false` for a `boolean`, `[]` for a `multi_choice`). A required field must have a value on every
  save, including one that was empty in the stored record.
  `PUT` does not create records; an unknown id returns `404`.
- Properties the schema does not define are rejected.
- System fields in the body are ignored, so a record read from the API can be
  changed and sent back as it is.
- Values are stored exactly as sent. Text is not trimmed.

## Schema API

The schema API lists, creates and deletes objects and their fields. Changes
apply at once: as soon as an object is created, the record API serves it.

| Method and path | Action | Success |
|---|---|---|
| `GET /api/schemas` | List every object, oldest first | `200` with `{ "items": [ … ] }` |
| `POST /api/schemas` | Create an object and its table | `201` with the schema and a `Location` header |
| `GET /api/schemas/{object}` | Read an object's schema | `200` with the schema |
| `DELETE /api/schemas/{object}` | Delete an object **and all its records** | `204` with no body |
| `POST /api/schemas/{object}/fields` | Add a field at the end | `201` with the field and a `Location` header |
| `GET /api/schemas/{object}/fields/{field}` | Read a field | `200` with the field |
| `DELETE /api/schemas/{object}/fields/{field}` | Delete a field **and its values** | `204` with no body |

Deleting is permanent. Editing an existing object or field is not available
yet.

### Creating an object

The body is a schema document in the [object schema format](schema-format.md).
The response is the schema with its defaults filled in:

```http
POST /api/schemas
Content-Type: application/json

{
  "formatVersion": 1,
  "name": "vendor",
  "fields": [
    { "name": "name", "type": "text", "required": true },
    { "name": "rating", "type": "number" }
  ]
}
```

```json
{
  "formatVersion": 1,
  "name": "vendor",
  "label": "Vendor",
  "fields": [
    { "name": "name", "label": "Name", "type": "text", "required": true },
    { "name": "rating", "label": "Rating", "type": "number", "required": false }
  ]
}
```

### Adding a field

The body is one field, with the same properties as a field in a schema
document. The response is the field with its defaults filled in:

```http
POST /api/schemas/vendor/fields
Content-Type: application/json

{ "name": "since", "label": "Vendor since", "type": "date" }
```

```json
{ "name": "since", "label": "Vendor since", "type": "date", "required": false }
```

Existing records get `null` in a new field, even a required one: a value is
then required the next time the record is saved.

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
| `https://kaashi.dev/problems/validation-failed` | `400` | The record, schema or field breaks the schema format. `issues` lists every problem, each with its `path` in the body: a field's name for a record, such as `fields[0].type` for a schema, such as `type` for a field (empty for the whole body). |
| `https://kaashi.dev/problems/unknown-object` | `404` | No schema defines the object. |
| `https://kaashi.dev/problems/record-not-found` | `404` | The object has no record with this id. |
| `https://kaashi.dev/problems/unknown-field` | `404` | The object has no field with this name. |
| `https://kaashi.dev/problems/object-exists` | `409` | An object with this name exists already. |
| `https://kaashi.dev/problems/table-exists` | `409` | The database has a table with records for this name, left from an earlier object. |
| `https://kaashi.dev/problems/field-exists` | `409` | The object has a field with this name already. |
| `https://kaashi.dev/problems/last-field` | `409` | The field is the object's only field. An object needs at least one; delete the object instead. |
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

- [`apps/server/src/records/`](../apps/server/src/records/): the record routes
  and the record stores (PostgreSQL, and an in-memory one used by tests).
- [`apps/server/src/schema/`](../apps/server/src/schema/): the schema routes
  and the schema stores (PostgreSQL, and an in-memory one used by tests).
- [`apps/server/src/problems.ts`](../apps/server/src/problems.ts): the problem
  responses.
- [`packages/shared/src/records/`](../packages/shared/src/records/): the
  record types and `validateRecord()`, which also runs in the browser.
