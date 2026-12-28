// The form that defines a new object and its fields. It checks the schema with
// the same validator as the server before sending it, and shows each problem
// next to the input it belongs to.

import { FORMAT_VERSION, type SchemaIssue, validateObjectSchema } from '@kaashi/shared';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router';
import { ApiError, PROBLEM_TYPES } from '../api';
import { emptyField, type FieldDraft, FieldInputs, fieldDocument } from '../components/FieldInputs';
import type { NoticeState } from '../components/Notice';
import { issuesByPath, nameFromLabel } from '../names';
import { useCreateObject } from '../queries';

interface FieldRow {
  key: number;
  draft: FieldDraft;
}

/** Issues the server reports as a conflict rather than a validation problem. */
function conflictIssues(error: ApiError): SchemaIssue[] | undefined {
  if (error.is(PROBLEM_TYPES.objectExists) || error.is(PROBLEM_TYPES.tableExists)) {
    return [{ path: 'name', message: error.message }];
  }
  return undefined;
}

export function NewObjectPage() {
  const navigate = useNavigate();
  const create = useCreateObject();
  const nextKey = useRef(1);
  const formRef = useRef<HTMLFormElement>(null);

  const [label, setLabel] = useState('');
  const [name, setName] = useState('');
  const [nameEdited, setNameEdited] = useState(false);
  const [fields, setFields] = useState<FieldRow[]>([{ key: 0, draft: emptyField() }]);
  const [issues, setIssues] = useState<SchemaIssue[]>([]);
  const [formError, setFormError] = useState<string>();
  const [focusId, setFocusId] = useState<string>();

  const errors = issuesByPath(issues);

  // After a failed check, move focus to the first input with a problem.
  useEffect(() => {
    if (issues.length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [issues]);

  // After adding a field, move focus to its first input.
  useEffect(() => {
    if (focusId) {
      document.getElementById(focusId)?.focus();
    }
  }, [focusId]);

  const updateField = (key: number, draft: FieldDraft) =>
    setFields((rows) => rows.map((row) => (row.key === key ? { key, draft } : row)));

  const addField = () => {
    const key = nextKey.current++;
    setFields((rows) => [...rows, { key, draft: emptyField() }]);
    setFocusId(`field-${key}-label`);
  };

  const removeField = (key: number) => {
    setFields((rows) => rows.filter((row) => row.key !== key));
    setIssues([]);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);

    const trimmedLabel = label.trim();
    const document = {
      formatVersion: FORMAT_VERSION,
      name: name.trim(),
      ...(trimmedLabel ? { label: trimmedLabel } : {}),
      fields: fields.map((row) => fieldDocument(row.draft)),
    };

    const result = validateObjectSchema(document);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues([]);

    create.mutate(document, {
      onSuccess: (schema) => {
        const state: NoticeState = { notice: `Object "${schema.label}" created.` };
        navigate(`/objects/${schema.name}`, { state });
      },
      onError: (error) => {
        if (error instanceof ApiError) {
          const found = error.issues.length > 0 ? error.issues : conflictIssues(error);
          if (found) {
            setIssues(found);
            return;
          }
        }
        setFormError(`Could not create the object: ${error.message}`);
      },
    });
  };

  // Problems that belong to no single input.
  const generalErrors = [errors.get(''), errors.get('fields'), formError].filter(Boolean);

  return (
    <>
      <title>New object · Kaashi</title>
      <Typography variant="h4" component="h1" gutterBottom>
        New object
      </Typography>
      <Typography sx={{ mb: 3 }}>
        Define the object and its fields. Names are used by the API and the database: lowercase
        letters, digits and underscores, starting with a letter. They are filled in from the labels,
        and you can change them.
      </Typography>

      <form ref={formRef} onSubmit={submit} noValidate aria-label="New object">
        <Stack spacing={3}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              id="object-label"
              label="Object label"
              value={label}
              onChange={(event) => {
                setLabel(event.target.value);
                if (!nameEdited) {
                  setName(nameFromLabel(event.target.value));
                }
              }}
              error={errors.has('label')}
              helperText={errors.get('label') ?? 'Shown in the UI, such as "Purchase order"'}
              sx={{ flex: 1 }}
            />
            <TextField
              id="object-name"
              label="Object name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setNameEdited(true);
              }}
              error={errors.has('name')}
              helperText={errors.get('name') ?? 'Such as purchase_order'}
              sx={{ flex: 1 }}
              slotProps={{ htmlInput: { spellCheck: false, autoCapitalize: 'none' } }}
            />
          </Stack>

          <Box component="section" aria-labelledby="fields-heading">
            <Typography variant="h6" component="h2" id="fields-heading" gutterBottom>
              Fields
            </Typography>
            <Stack spacing={2}>
              {fields.map((row, index) => {
                const path = `fields[${index}]`;
                const headingId = `field-${row.key}-heading`;
                return (
                  <Paper
                    key={row.key}
                    variant="outlined"
                    role="group"
                    aria-labelledby={headingId}
                    sx={{ p: 2 }}
                  >
                    <Stack direction="row" sx={{ alignItems: 'center', mb: 2 }}>
                      <Typography variant="subtitle2" component="h3" id={headingId}>
                        Field {index + 1}
                      </Typography>
                      <IconButton
                        aria-label={`Remove field ${index + 1}`}
                        onClick={() => removeField(row.key)}
                        disabled={fields.length === 1}
                        size="small"
                        sx={{ ml: 'auto' }}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Stack>
                    <FieldInputs
                      id={`field-${row.key}`}
                      value={row.draft}
                      onChange={(draft) => updateField(row.key, draft)}
                      errors={{
                        label: errors.get(`${path}.label`),
                        name: errors.get(`${path}.name`),
                        type: errors.get(`${path}.type`),
                      }}
                    />
                    {errors.has(path) && (
                      <Alert severity="error" sx={{ mt: 2 }}>
                        {errors.get(path)}
                      </Alert>
                    )}
                  </Paper>
                );
              })}
            </Stack>
            <Button onClick={addField} startIcon={<AddOutlined />} sx={{ mt: 2 }}>
              Add another field
            </Button>
          </Box>

          {generalErrors.map((message) => (
            <Alert key={message} severity="error">
              {message}
            </Alert>
          ))}

          <Stack direction="row" spacing={2}>
            <Button type="submit" variant="contained" disabled={create.isPending}>
              {create.isPending ? 'Creating…' : 'Create object'}
            </Button>
            <Button component={RouterLink} to="/objects">
              Cancel
            </Button>
          </Stack>
        </Stack>
      </form>
    </>
  );
}
