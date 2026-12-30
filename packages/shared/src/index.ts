// Code shared by the Kaashi server and web app.

export {
  type DataRecord,
  type FieldValue,
  type RecordValues,
  SYSTEM_FIELD_NAMES,
} from './records/record.js';
export {
  isCalendarDate,
  type RecordContext,
  type RecordValidationResult,
  readRecord,
  validateRecord,
} from './records/validate.js';

export {
  type ChoiceOption,
  FIELD_TYPES,
  type FieldSchema,
  type FieldType,
  FORMAT_VERSION,
  MAX_NAME_LENGTH,
  NAME_PATTERN,
  type ObjectSchema,
  OPTION_FIELD_TYPES,
  RESERVED_FIELD_NAMES,
} from './schema/format.js';
export { labelFromName } from './schema/labels.js';
export {
  type FieldValidationResult,
  formatPath,
  type SchemaIssue,
  type ValidationResult,
  validateNewField,
  validateObjectSchema,
} from './schema/validate.js';
