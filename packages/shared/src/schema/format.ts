// Rules of the Kaashi object schema format. See docs/schema-format.md for the
// full specification.

/** The schema format version this code reads and writes. */
export const FORMAT_VERSION = 1;

/** Field types available in schemas. */
export const FIELD_TYPES = ['text', 'number', 'boolean', 'date', 'choice', 'multi_choice'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

/** Field types whose values come from the field's `options`. */
export const OPTION_FIELD_TYPES: readonly FieldType[] = ['choice', 'multi_choice'];

/**
 * Object and field names: lowercase letters, digits and underscores, starting
 * with a letter. Lowercase only, so names cannot collide by letter case in
 * databases or file systems that ignore case.
 */
export const NAME_PATTERN = /^[a-z][a-z0-9_]*$/;

/** Longest allowed name: PostgreSQL's identifier limit. */
export const MAX_NAME_LENGTH = 63;

/**
 * Field names the platform adds to every object itself. Names starting with an
 * underscore are reserved for future system fields too; NAME_PATTERN already
 * excludes them.
 */
export const RESERVED_FIELD_NAMES = ['id', 'created_at', 'updated_at'] as const;

/** One option of a `choice` or `multi_choice` field: the stored value and the label shown for it. */
export interface ChoiceOption {
  value: string;
  label: string;
}

/** A field in a loaded schema, with defaults applied. */
export interface FieldSchema {
  name: string;
  label: string;
  type: FieldType;
  required: boolean;
  /** The choices of a `choice` or `multi_choice` field, in the order shown; only those types have them. */
  options?: ChoiceOption[];
}

/** An object schema after validation, with defaults applied. */
export interface ObjectSchema {
  formatVersion: typeof FORMAT_VERSION;
  name: string;
  label: string;
  fields: FieldSchema[];
}
