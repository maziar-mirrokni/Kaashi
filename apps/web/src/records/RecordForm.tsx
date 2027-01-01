// The form generated from an object's schema: one input per field, in schema
// order. Creates a record, or replaces an existing one (ADR-0066). Warns
// before leaving with unsaved changes.

import type { DataRecord, ObjectSchema, RecordValues, SchemaIssue } from '@kaashi/shared';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useBlocker, useNavigate } from 'react-router';
import { ApiError } from '../api';
import type { NoticeState } from '../components/Notice';
import { issuesByPath } from '../names';
import { useSaveRecord } from '../queries';
import { FieldInput } from './FieldInput';
import { checkForm, draftOf, type FormDraft, type InputValue } from './form';

interface RecordFormProps {
  schema: ObjectSchema;
  /** The record to edit; a new record when missing. */
  record?: DataRecord;
}

/** A stored record's field values, as the validator compares them. */
function storedValues(schema: ObjectSchema, record: DataRecord): RecordValues {
  return Object.fromEntries(schema.fields.map((field) => [field.name, record[field.name] ?? null]));
}

// Inputs hold strings, booleans and arrays of strings, so JSON compares them exactly.
const sameDraft = (a: FormDraft, b: FormDraft) =>
  Object.keys(a).every((name) => JSON.stringify(a[name]) === JSON.stringify(b[name]));

export function RecordForm({ schema, record }: RecordFormProps) {
  const navigate = useNavigate();
  const save = useSaveRecord(schema.name, record?.id);
  const formRef = useRef<HTMLFormElement>(null);

  const [baseline, setBaseline] = useState(() => draftOf(schema, record));
  const [draft, setDraft] = useState(baseline);
  const [issues, setIssues] = useState<SchemaIssue[]>([]);
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const errors = issuesByPath(issues);

  const dirty = !sameDraft(draft, baseline);
  // Read when a navigation starts; cleared just before navigating to a created record.
  const guard = useRef(dirty);
  guard.current = dirty;

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      guard.current && currentLocation.pathname !== nextLocation.pathname,
  );

  // Closing the tab or reloading with unsaved changes: the browser asks.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // After a failed check, move focus to the first input with a problem.
  useEffect(() => {
    if (issues.length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [issues]);

  const change = (name: string, value: InputValue) => {
    setDraft((current) => ({ ...current, [name]: value }));
    setSaved(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    setSaved(false);

    const check = checkForm(
      schema,
      draft,
      record ? { existing: storedValues(schema, record) } : {},
    );
    if (!check.ok) {
      setIssues(check.issues);
      return;
    }
    setIssues([]);

    save.mutate(check.values, {
      onSuccess: (savedRecord) => {
        if (record) {
          const current = draftOf(schema, savedRecord);
          setBaseline(current);
          setDraft(current);
          setSaved(true);
          return;
        }
        guard.current = false;
        const state: NoticeState = { notice: `${schema.label} created.` };
        navigate(`/data/${schema.name}/${savedRecord.id}`, { state });
      },
      onError: (error) => {
        if (error instanceof ApiError && error.issues.length > 0) {
          setIssues(error.issues);
          return;
        }
        setFormError(`Could not save: ${error.message}`);
      },
    });
  };

  const generalErrors = [errors.get(''), formError].filter(Boolean);

  return (
    <>
      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        aria-label={record ? `Edit ${schema.label}` : `New ${schema.label}`}
      >
        <Stack spacing={3} sx={{ alignItems: 'flex-start', mt: 3 }}>
          {schema.fields.map((field) => (
            <FieldInput
              key={field.name}
              id={`field-${field.name}`}
              field={field}
              value={draft[field.name] ?? ''}
              onChange={(value) => change(field.name, value)}
              error={errors.get(field.name)}
              disabled={save.isPending}
            />
          ))}

          {generalErrors.map((message) => (
            <Alert key={message} severity="error" sx={{ alignSelf: 'stretch' }}>
              {message}
            </Alert>
          ))}
          {saved && (
            <Alert severity="success" role="status" sx={{ alignSelf: 'stretch' }}>
              Saved.
            </Alert>
          )}

          <Stack direction="row" spacing={2}>
            <Button type="submit" variant="contained" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : record ? 'Save' : `Create ${schema.label}`}
            </Button>
            <Button component={RouterLink} to={`/objects/${schema.name}`}>
              {record ? 'Close' : 'Cancel'}
            </Button>
          </Stack>
        </Stack>
      </form>

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        aria-labelledby="leave-title"
        aria-describedby="leave-description"
      >
        <DialogTitle id="leave-title">Leave without saving?</DialogTitle>
        <DialogContent>
          <DialogContentText id="leave-description">
            Your changes to this {schema.label} have not been saved. If you leave, they are lost.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => blocker.reset?.()} autoFocus>
            Stay
          </Button>
          <Button onClick={() => blocker.proceed?.()} color="error">
            Leave
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
