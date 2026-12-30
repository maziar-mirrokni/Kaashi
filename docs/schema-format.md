# Object schema format

An **object schema** describes one kind of business object, such as a vendor
or a purchase requisition: its name, how it is labelled in the UI, and its
fields. Kaashi generates the API and the UI for an object from its schema.

This document specifies **format version 1**.

## Where schemas live

A schema is a JSON document. Objects are created and deleted through the
[schema API](api.md#schema-api), which checks each document against this
format, and Kaashi keeps the documents in its database (see
[Database](database.md#object-schemas)). The API returns them in this format,
with the [defaults](#labels) filled in.

## Example

```json
{
  "formatVersion": 1,
  "name": "vendor",
  "label": "Vendor",
  "fields": [
    { "name": "name", "label": "Name", "type": "text", "required": true },
    { "name": "contact_email", "label": "Contact email", "type": "text" },
    { "name": "rating", "label": "Rating", "type": "number" },
    { "name": "is_active", "label": "Active", "type": "boolean" },
    { "name": "since", "label": "Vendor since", "type": "date" }
  ]
}
```

Send it to `POST /api/schemas` to create the object.

## Object properties

| Property | Required | Type | Description |
|---|---|---|---|
| `formatVersion` | Yes | number | The schema format version. Must be `1`. |
| `name` | Yes | string | The object's name, used by the API and the database. See [Names](#names). |
| `label` | No | string | The name shown in the UI, such as "Vendor". Defaults to a label derived from `name`. |
| `fields` | Yes | array | The object's fields, in the order the UI shows them. At least one field. |

## Field properties

| Property | Required | Type | Description |
|---|---|---|---|
| `name` | Yes | string | The field's name, used by the API and the database. See [Names](#names). Unique within the object. |
| `label` | No | string | The name shown in the UI. Defaults to a label derived from `name`. |
| `type` | Yes | string | The field type. See [Field types](#field-types). |
| `required` | No | `true` or `false` | Whether every record must have a value. Defaults to `false`. For a `boolean`, required means it must be `true` (checked); for a `multi_choice`, at least one option must be chosen. |
| `options` | For `choice` and `multi_choice` only | array | The field's options, in the order shown. See [Options](#options). Not allowed on other types. |

## Field types

| Type | Values |
|---|---|
| `text` | A string. |
| `number` | A number. |
| `boolean` | `true` or `false`: a checkbox. Never empty; unchecked is `false`. |
| `date` | A calendar date. |
| `choice` | One of the field's [options](#options), stored as its value. |
| `multi_choice` | Any number of the field's [options](#options), stored as a list of their values. Never empty; nothing chosen is an empty list. |

The values each type accepts in a record are defined in the
[record API](api.md#sending-a-record). Later versions add more types, such as
`status`, `reference` and `calculated`, and type-specific options such as
minimum and maximum values.

### Options

A `choice` or `multi_choice` field lists its options in `options`, at
least one:

```json
{ "name": "approval", "type": "choice", "required": true,
  "options": [
    { "value": "yes", "label": "Yes" },
    { "value": "no", "label": "No" },
    { "value": "needs_review", "label": "Needs review" } ] }
```

| Property | Required | Type | Description |
|---|---|---|---|
| `value` | Yes | string | What a record stores. Follows the [name rules](#names). Unique within the field. |
| `label` | No | string | What the UI shows. Defaults to a label derived from `value`, as for fields. |

Records store the value, so a label can be renamed without changing any
record. A yes/no question is a `choice` with two options; a `boolean` is a
single checkbox. A `multi_choice` field takes the same options, and a record
may choose several:

```json
{ "name": "departments", "type": "multi_choice",
  "options": [
    { "value": "it", "label": "IT" },
    { "value": "finance", "label": "Finance" },
    { "value": "sales", "label": "Sales" } ] }
```

## Names

Object and field names:

- use only lowercase letters `a`–`z`, digits and underscores (`_`)
- start with a letter
- are at most 63 characters long

Names are lowercase only, so two names can never differ just by letter case.
Some databases and file systems ignore case and would treat them as the same.

The field names `id`, `created_at` and `updated_at` are **reserved**: the
platform adds these fields to every object itself.

Names starting with an underscore (`_`) are also reserved for the platform.
The rules above already keep them out of schemas. System fields added in
future versions, such as a workflow status, will use them, so they can never
clash with a field that a schema defines.

## Labels

Labels are what the UI shows. When a label is missing it is derived from the
name: underscores become spaces and the first letter is capitalised, so
`contact_email` becomes "Contact email".

Labels may contain any text but must not be empty. Leading and trailing spaces
are removed.

## Validation

A schema is rejected when it breaks any rule above, including when it contains
a property this document does not define (for example a misspelt
`"requird"`). Every problem is reported at once, with its path in the
document, as the `issues` of a [validation problem](api.md#errors):

```json
[
  { "path": "fields[1].type", "message": "unknown field type \"txt\"; expected one of text, number, boolean, date, choice, multi_choice" },
  { "path": "fields[2]", "message": "unknown property \"requird\"" },
  { "path": "fields[2].name", "message": "duplicate field name \"name\" (already used by fields[0])" }
]
```

## Versioning

`formatVersion` changes only when a change would break existing schemas.
Additions that existing schemas can ignore, such as new field types or new
optional properties, keep version 1.

## Implementation

- [`packages/shared/src/schema/`](../packages/shared/src/schema/): the format's
  rules, its TypeScript types, `validateObjectSchema()` and
  `validateNewField()`, which also run in the browser.
- [`apps/server/src/schema/`](../apps/server/src/schema/): the schema API and
  the schema store, which keeps the documents in the database.
