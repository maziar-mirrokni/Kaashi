// The inputs for one field (label, name, type, required, and a choice field's
// options), used by the new object form and by the form that adds a field to
// an object.

import { FIELD_TYPES, type FieldSchema, type FieldType, OPTION_FIELD_TYPES } from '@kaashi/shared';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { nameFromLabel } from '../names';

export const TYPE_LABELS: Record<FieldType, string> = {
  text: 'Text',
  number: 'Number',
  boolean: 'Checkbox',
  date: 'Date',
  choice: 'Choice',
  multi_choice: 'Multiple choice',
};

/** True for the types whose values come from the field's options. */
const hasOptions = (type: FieldType) => OPTION_FIELD_TYPES.includes(type);

/** How a field's type is shown: a choice also lists its options. */
export function describeType(field: FieldSchema): string {
  if (field.options) {
    return `${TYPE_LABELS[field.type]}: ${field.options.map((option) => option.label).join(', ')}`;
  }
  return TYPE_LABELS[field.type];
}

/** A choice option as it is being typed in. */
export interface OptionDraft {
  /** Stable key for React; not sent. */
  key: number;
  label: string;
  value: string;
  /** True once the value was typed by hand; until then it follows the label. */
  valueEdited: boolean;
}

/** A field as it is being typed in. */
export interface FieldDraft {
  label: string;
  name: string;
  /** True once the name was typed by hand; until then it follows the label. */
  nameEdited: boolean;
  type: FieldType;
  required: boolean;
  /** Used when the type is choice. */
  options: OptionDraft[];
}

let nextOptionKey = 1;
const emptyOption = (): OptionDraft => ({
  key: nextOptionKey++,
  label: '',
  value: '',
  valueEdited: false,
});

export const emptyField = (): FieldDraft => ({
  label: '',
  name: '',
  nameEdited: false,
  type: 'text',
  required: false,
  options: [],
});

/** The field definition sent to the API; empty labels are left out, so the API derives them. */
export function fieldDocument(draft: FieldDraft) {
  const label = draft.label.trim();
  return {
    name: draft.name.trim(),
    ...(label ? { label } : {}),
    type: draft.type,
    required: draft.required,
    ...(hasOptions(draft.type)
      ? {
          options: draft.options.map((option) => {
            const optionLabel = option.label.trim();
            return { value: option.value.trim(), ...(optionLabel ? { label: optionLabel } : {}) };
          }),
        }
      : {}),
  };
}

/** Finds the problem for a path relative to the field, such as `name` or `options[0].value`. */
export type FieldErrors = (path: string) => string | undefined;

interface FieldInputsProps {
  /** Unique prefix for the inputs' ids. */
  id: string;
  value: FieldDraft;
  onChange: (value: FieldDraft) => void;
  errors?: FieldErrors;
  disabled?: boolean;
}

const noErrors: FieldErrors = () => undefined;

export function FieldInputs({
  id,
  value,
  onChange,
  errors = noErrors,
  disabled,
}: FieldInputsProps) {
  const changeType = (type: FieldType) => {
    // A choice starts with two options, enough for a yes/no question.
    const options =
      hasOptions(type) && value.options.length === 0
        ? [emptyOption(), emptyOption()]
        : value.options;
    onChange({ ...value, type, options });
  };

  return (
    <Stack spacing={2}>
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
            onChange({
              ...value,
              label,
              name: value.nameEdited ? value.name : nameFromLabel(label),
            });
          }}
          error={Boolean(errors('label'))}
          helperText={errors('label')}
          disabled={disabled}
          size="small"
          sx={{ flex: 2 }}
        />
        <TextField
          id={`${id}-name`}
          label="Name"
          value={value.name}
          onChange={(event) => onChange({ ...value, name: event.target.value, nameEdited: true })}
          error={Boolean(errors('name'))}
          helperText={errors('name')}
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
          onChange={(event) => changeType(event.target.value as FieldType)}
          error={Boolean(errors('type'))}
          helperText={errors('type')}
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
      {hasOptions(value.type) && (
        <OptionInputs
          id={`${id}-options`}
          options={value.options}
          onChange={(options) => onChange({ ...value, options })}
          errors={errors}
          disabled={disabled}
        />
      )}
    </Stack>
  );
}

interface OptionInputsProps {
  id: string;
  options: OptionDraft[];
  onChange: (options: OptionDraft[]) => void;
  errors: FieldErrors;
  disabled: boolean | undefined;
}

/** The options of a choice field: one row per option, with its label and stored value. */
function OptionInputs({ id, options, onChange, errors, disabled }: OptionInputsProps) {
  const [focusKey, setFocusKey] = useState<number>();

  // After adding an option, move focus to its label.
  useEffect(() => {
    if (focusKey !== undefined) {
      document.getElementById(`${id}-${focusKey}-label`)?.focus();
    }
  }, [focusKey, id]);

  const update = (key: number, change: Partial<OptionDraft>) =>
    onChange(options.map((option) => (option.key === key ? { ...option, ...change } : option)));

  const add = () => {
    const option = emptyOption();
    onChange([...options, option]);
    setFocusKey(option.key);
  };

  return (
    <Box
      role="group"
      aria-labelledby={`${id}-heading`}
      sx={{ pl: { sm: 2 }, borderLeft: { sm: 2 }, borderColor: { sm: 'divider' } }}
    >
      <Typography variant="subtitle2" component="h4" id={`${id}-heading`} sx={{ mb: 1 }}>
        Options
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        The choices people pick from. The value is what is stored; it is filled in from the label.
      </Typography>
      <Stack spacing={2}>
        {options.map((option, index) => {
          const path = `options[${index}]`;
          const rowId = `${id}-${option.key}`;
          return (
            <Stack
              key={option.key}
              role="group"
              aria-label={`Option ${index + 1}`}
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              sx={{ alignItems: { sm: 'flex-start' } }}
            >
              <TextField
                id={`${rowId}-label`}
                label="Option label"
                value={option.label}
                onChange={(event) => {
                  const label = event.target.value;
                  update(option.key, {
                    label,
                    value: option.valueEdited ? option.value : nameFromLabel(label),
                  });
                }}
                error={Boolean(errors(`${path}.label`))}
                helperText={errors(`${path}.label`)}
                disabled={disabled}
                size="small"
                sx={{ flex: 1 }}
              />
              <TextField
                id={`${rowId}-value`}
                label="Option value"
                value={option.value}
                onChange={(event) =>
                  update(option.key, { value: event.target.value, valueEdited: true })
                }
                error={Boolean(errors(`${path}.value`) ?? errors(path))}
                helperText={errors(`${path}.value`) ?? errors(path)}
                disabled={disabled}
                size="small"
                sx={{ flex: 1 }}
                slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
              />
              <IconButton
                aria-label={`Remove option ${index + 1}`}
                onClick={() => onChange(options.filter((other) => other.key !== option.key))}
                disabled={disabled || options.length === 1}
                size="small"
                sx={{ alignSelf: { sm: 'center' } }}
              >
                <DeleteOutlined fontSize="small" />
              </IconButton>
            </Stack>
          );
        })}
      </Stack>
      {errors('options') && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {errors('options')}
        </Alert>
      )}
      <Button onClick={add} startIcon={<AddOutlined />} disabled={disabled} sx={{ mt: 1 }}>
        Add option
      </Button>
    </Box>
  );
}
