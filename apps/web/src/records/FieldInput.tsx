// The input for each field type (ADR-0064). One entry per type: a new field
// type, such as a status (V1-12) or a reference (V1-13), adds an entry here.

import type { FieldSchema, FieldType } from '@kaashi/shared';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import TextField from '@mui/material/TextField';
import type { ComponentType } from 'react';
import type { InputValue } from './form';

export interface FieldInputProps {
  /** The input's id; its message, when there is one, is `${id}-message`. */
  id: string;
  field: FieldSchema;
  value: InputValue;
  onChange: (value: InputValue) => void;
  /** The problem to show, if any. */
  error: string | undefined;
  disabled: boolean;
}

const text = (value: InputValue) => (typeof value === 'string' ? value : '');

function TextInput({ id, field, value, onChange, error, disabled }: FieldInputProps) {
  return (
    <TextField
      id={id}
      label={field.label}
      required={field.required}
      value={text(value)}
      onChange={(event) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      disabled={disabled}
      fullWidth
    />
  );
}

/**
 * A text box, not \`type="number"\`: number inputs change with the mouse wheel
 * and drop what they can't read, so the form reads and checks the text itself.
 */
function NumberInput({ id, field, value, onChange, error, disabled }: FieldInputProps) {
  return (
    <TextField
      id={id}
      label={field.label}
      required={field.required}
      value={text(value)}
      onChange={(event) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      disabled={disabled}
      fullWidth
      slotProps={{ htmlInput: { inputMode: 'decimal', autoComplete: 'off' } }}
    />
  );
}

/** The browser's own date input: keyboard-accessible, in the user's date format. */
function DateInput({ id, field, value, onChange, error, disabled }: FieldInputProps) {
  return (
    <TextField
      id={id}
      type="date"
      label={field.label}
      required={field.required}
      value={text(value)}
      onChange={(event) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      disabled={disabled}
      sx={{ minWidth: '12rem' }}
      slotProps={{ inputLabel: { shrink: true } }}
    />
  );
}

/** A checkbox: unchecked is false. A required checkbox must be checked. */
function CheckboxInput({ id, field, value, onChange, error, disabled }: FieldInputProps) {
  const messageId = `${id}-message`;
  return (
    <FormControl error={Boolean(error)} disabled={disabled}>
      <FormControlLabel
        required={field.required}
        label={field.label}
        control={
          <Checkbox
            id={id}
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
            slotProps={{
              input: {
                'aria-invalid': Boolean(error),
                ...(error ? { 'aria-describedby': messageId } : {}),
              },
            }}
          />
        }
      />
      {error && <FormHelperText id={messageId}>{error}</FormHelperText>}
    </FormControl>
  );
}

/** A dropdown of the field's options. An empty first entry means no value. */
function EnumInput({ id, field, value, onChange, error, disabled }: FieldInputProps) {
  return (
    <TextField
      id={id}
      select
      label={field.label}
      required={field.required}
      value={text(value)}
      onChange={(event) => onChange(event.target.value)}
      error={Boolean(error)}
      helperText={error}
      disabled={disabled}
      sx={{ minWidth: '16rem' }}
      slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
    >
      <option value="">{field.required ? 'Select…' : 'None'}</option>
      {(field.options ?? []).map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </TextField>
  );
}

export const FIELD_INPUTS: Record<FieldType, ComponentType<FieldInputProps>> = {
  text: TextInput,
  number: NumberInput,
  date: DateInput,
  boolean: CheckboxInput,
  enum: EnumInput,
};

export function FieldInput(props: FieldInputProps) {
  const Input = FIELD_INPUTS[props.field.type];
  return <Input {...props} />;
}
