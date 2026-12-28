// The inputs for one field (label, name, type, required), used by the new
// object form and by the form that adds a field to an object.

import { FIELD_TYPES, type FieldType } from '@kaashi/shared';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { nameFromLabel } from '../names';

export const TYPE_LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  boolean: 'Yes/No',
  date: 'Date',
};

/** A field as it is being typed in. */
export interface FieldDraft {
  label: string;
  name: string;
  /** True once the name was typed by hand; until then it follows the label. */
  nameEdited: boolean;
  type: FieldType;
  required: boolean;
}

export const emptyField = (): FieldDraft => ({
  label: '',
  name: '',
  nameEdited: false,
  type: 'text',
  required: false,
});

/** The field definition sent to the API; an empty label is left out, so the API derives one. */
export function fieldDocument(draft: FieldDraft) {
  const label = draft.label.trim();
  return {
    name: draft.name.trim(),
    ...(label ? { label } : {}),
    type: draft.type,
    required: draft.required,
  };
}

export interface FieldErrors {
  label?: string | undefined;
  name?: string | undefined;
  type?: string | undefined;
  required?: string | undefined;
}

interface FieldInputsProps {
  /** Unique prefix for the inputs' ids. */
  id: string;
  value: FieldDraft;
  onChange: (value: FieldDraft) => void;
  errors?: FieldErrors;
  disabled?: boolean;
}

export function FieldInputs({ id, value, onChange, errors = {}, disabled }: FieldInputsProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ alignItems: { sm: 'flex-start' } }}
    >
      <TextField
        id={`${id}-label`}
        label="Label"
        value={value.label}
        onChange={(event) => {
          const label = event.target.value;
          onChange({ ...value, label, name: value.nameEdited ? value.name : nameFromLabel(label) });
        }}
        error={Boolean(errors.label)}
        helperText={errors.label}
        disabled={disabled}
        size="small"
        sx={{ flex: 2 }}
      />
      <TextField
        id={`${id}-name`}
        label="Name"
        value={value.name}
        onChange={(event) => onChange({ ...value, name: event.target.value, nameEdited: true })}
        error={Boolean(errors.name)}
        helperText={errors.name}
        disabled={disabled}
        size="small"
        sx={{ flex: 2 }}
        slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
      />
      <TextField
        id={`${id}-type`}
        select
        label="Type"
        value={value.type}
        onChange={(event) => onChange({ ...value, type: event.target.value as FieldType })}
        error={Boolean(errors.type)}
        helperText={errors.type}
        disabled={disabled}
        size="small"
        sx={{ flex: 1, minWidth: '8rem' }}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        {FIELD_TYPES.map((type) => (
          <option key={type} value={type}>
            {TYPE_LABELS[type]}
          </option>
        ))}
      </TextField>
      <FormControlLabel
        control={
          <Checkbox
            id={`${id}-required`}
            checked={value.required}
            onChange={(event) => onChange({ ...value, required: event.target.checked })}
            disabled={disabled}
          />
        }
        label="Required"
        sx={{ whiteSpace: 'nowrap' }}
      />
    </Stack>
  );
}
