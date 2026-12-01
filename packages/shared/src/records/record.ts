// Records: the data stored for an object. See docs/api.md.

import { RESERVED_FIELD_NAMES } from '../schema/format.js';

/** A field's value in a record. Empty fields are `null`. */
export type FieldValue = string | number | boolean | null;

/** The values of a record's schema fields, keyed by field name. */
export type RecordValues = Record<string, FieldValue>;

/** Fields the platform adds to every record. Their names are reserved in schemas. */
export const SYSTEM_FIELD_NAMES = RESERVED_FIELD_NAMES;

/**
 * A stored record: the system fields followed by every schema field, in schema
 * order. Timestamps are ISO 8601 in UTC.
 */
export interface DataRecord {
  id: string;
  created_at: string;
  updated_at: string;
  [field: string]: FieldValue;
}
