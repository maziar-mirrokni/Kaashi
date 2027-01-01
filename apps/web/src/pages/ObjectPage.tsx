// One object: its fields, a form to add a field, and buttons to delete a
// field or the whole object. Deleting asks first, as it drops data (ADR-0054).

import {
  type FieldSchema,
  type ObjectSchema,
  type SchemaIssue,
  validateNewField,
} from '@kaashi/shared';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router';
import { ApiError, PROBLEM_TYPES } from '../api';
import { ConfirmDeleteDialog } from '../components/ConfirmDeleteDialog';
import {
  describeType,
  emptyField,
  type FieldDraft,
  FieldInputs,
  fieldDocument,
} from '../components/FieldInputs';
import { Notice, type NoticeState } from '../components/Notice';
import { issuesByPath } from '../names';
import { useAddField, useDeleteField, useDeleteObject, useObject } from '../queries';

export function ObjectPage() {
  const { object: name = '' } = useParams();
  const object = useObject(name);

  if (object.isPending) {
    return <CircularProgress aria-label="Loading the object" />;
  }
  if (object.isError) {
    const notFound =
      object.error instanceof ApiError && object.error.is(PROBLEM_TYPES.unknownObject);
    return (
      <>
        <title>{`${notFound ? 'Object not found' : 'Error'} · Kaashi`}</title>
        <Typography variant="h4" component="h1" gutterBottom>
          {notFound ? 'Object not found' : 'Could not load the object'}
        </Typography>
        <Typography sx={{ mb: 2 }}>
          {notFound ? `There is no object named "${name}".` : object.error.message}
        </Typography>
        <Link component={RouterLink} to="/objects">
          Back to objects
        </Link>
      </>
    );
  }
  return <ObjectDetails schema={object.data} />;
}

function ObjectDetails({ schema }: { schema: ObjectSchema }) {
  const navigate = useNavigate();
  const deleteObject = useDeleteObject();
  const deleteField = useDeleteField(schema.name);
  const [objectDialogOpen, setObjectDialogOpen] = useState(false);
  const [fieldToDelete, setFieldToDelete] = useState<FieldSchema>();
  const lastField = schema.fields.length === 1;

  const confirmDeleteObject = () =>
    deleteObject.mutate(schema.name, {
      onSuccess: () => {
        const state: NoticeState = { notice: `Object "${schema.label}" deleted.` };
        navigate('/objects', { state });
      },
    });

  const confirmDeleteField = () => {
    if (fieldToDelete) {
      deleteField.mutate(fieldToDelete.name, { onSuccess: () => setFieldToDelete(undefined) });
    }
  };

  return (
    <>
      <title>{`${schema.label} · Kaashi`}</title>
      <Link component={RouterLink} to="/objects" sx={{ display: 'inline-block', mb: 2 }}>
        Objects
      </Link>
      <Stack
        direction="row"
        sx={{ alignItems: 'flex-start', justifyContent: 'space-between', mb: 3 }}
      >
        <Box>
          <Typography variant="h4" component="h1">
            {schema.label}
          </Typography>
          <Typography color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            {schema.name}
          </Typography>
        </Box>
        <Stack direction="row" spacing={2}>
          <Button
            component={RouterLink}
            to={`/data/${schema.name}/new`}
            variant="contained"
            startIcon={<AddOutlined />}
          >
            New record
          </Button>
          <Button
            color="error"
            variant="outlined"
            startIcon={<DeleteOutlined />}
            onClick={() => {
              deleteObject.reset();
              setObjectDialogOpen(true);
            }}
          >
            Delete object
          </Button>
        </Stack>
      </Stack>
      <Notice />

      <Box component="section" aria-labelledby="fields-heading" sx={{ mb: 4 }}>
        <Typography variant="h6" component="h2" id="fields-heading" gutterBottom>
          Fields
        </Typography>
        <TableContainer>
          <Table aria-labelledby="fields-heading">
            <TableHead>
              <TableRow>
                <TableCell>Label</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Required</TableCell>
                <TableCell>
                  <Box component="span" sx={visuallyHidden}>
                    Actions
                  </Box>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {schema.fields.map((field) => (
                <TableRow key={field.name}>
                  <TableCell>{field.label}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{field.name}</TableCell>
                  <TableCell>{describeType(field)}</TableCell>
                  <TableCell>{field.required ? 'Yes' : 'No'}</TableCell>
                  <TableCell align="right">
                    <IconButton
                      aria-label={`Delete field ${field.label}`}
                      onClick={() => {
                        deleteField.reset();
                        setFieldToDelete(field);
                      }}
                      disabled={lastField}
                      size="small"
                    >
                      <DeleteOutlined fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {lastField && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            An object needs at least one field, so its last field cannot be deleted. Delete the
            object instead.
          </Typography>
        )}
      </Box>

      <AddFieldForm schema={schema} />

      <ConfirmDeleteDialog
        open={objectDialogOpen}
        title={`Delete the object "${schema.label}"?`}
        confirmText={schema.name}
        pending={deleteObject.isPending}
        error={deleteObject.error?.message}
        onConfirm={confirmDeleteObject}
        onClose={() => setObjectDialogOpen(false)}
      >
        This permanently deletes the object and all of its records. It cannot be undone.
      </ConfirmDeleteDialog>

      <ConfirmDeleteDialog
        open={fieldToDelete !== undefined}
        title={`Delete the field "${fieldToDelete?.label ?? ''}"?`}
        pending={deleteField.isPending}
        error={deleteField.error?.message}
        onConfirm={confirmDeleteField}
        onClose={() => setFieldToDelete(undefined)}
      >
        This permanently deletes the field and its value in every record. It cannot be undone.
      </ConfirmDeleteDialog>
    </>
  );
}

// Read by screen readers, not shown. Sizes are strings: in sx, the number 1
// means 100%, not one pixel.
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;

function AddFieldForm({ schema }: { schema: ObjectSchema }) {
  const addField = useAddField(schema.name);
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<FieldDraft>(emptyField);
  const [issues, setIssues] = useState<SchemaIssue[]>([]);
  const [formError, setFormError] = useState<string>();
  const [added, setAdded] = useState<string>();
  const errors = issuesByPath(issues);

  useEffect(() => {
    if (issues.length > 0) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [issues]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(undefined);
    setAdded(undefined);

    const field = fieldDocument(draft);
    if (schema.fields.some((existing) => existing.name === field.name)) {
      setIssues([
        { path: 'name', message: `this object already has a field named "${field.name}"` },
      ]);
      return;
    }
    const result = validateNewField(schema, field);
    if (!result.ok) {
      setIssues(result.issues);
      return;
    }
    setIssues([]);

    addField.mutate(field, {
      onSuccess: (created) => {
        setDraft(emptyField());
        setAdded(`Field "${created.label}" added.`);
        document.getElementById('new-field-label')?.focus();
      },
      onError: (error) => {
        if (error instanceof ApiError) {
          if (error.issues.length > 0) {
            setIssues(error.issues);
            return;
          }
          if (error.is(PROBLEM_TYPES.fieldExists)) {
            setIssues([{ path: 'name', message: error.message }]);
            return;
          }
        }
        setFormError(`Could not add the field: ${error.message}`);
      },
    });
  };

  return (
    <Paper component="section" variant="outlined" aria-labelledby="add-field-heading" sx={{ p: 2 }}>
      <Typography variant="h6" component="h2" id="add-field-heading" gutterBottom>
        Add a field
      </Typography>
      <form ref={formRef} onSubmit={submit} noValidate aria-labelledby="add-field-heading">
        <FieldInputs
          id="new-field"
          value={draft}
          onChange={setDraft}
          errors={(path) => errors.get(path)}
          disabled={addField.isPending}
        />
        {[errors.get(''), formError].filter(Boolean).map((message) => (
          <Alert key={message} severity="error" sx={{ mt: 2 }}>
            {message}
          </Alert>
        ))}
        {added && (
          <Alert severity="success" role="status" sx={{ mt: 2 }}>
            {added}
          </Alert>
        )}
        <Button
          type="submit"
          variant="contained"
          startIcon={<AddOutlined />}
          disabled={addField.isPending}
          sx={{ mt: 2 }}
        >
          {addField.isPending ? 'Adding…' : 'Add field'}
        </Button>
      </form>
    </Paper>
  );
}
