// A record's form: /data/{object}/new for a new record, /data/{object}/{id}
// to edit one (ADR-0061).

import type { DataRecord, ObjectSchema } from '@kaashi/shared';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink, useParams } from 'react-router';
import { ApiError, PROBLEM_TYPES } from '../api';
import { Notice } from '../components/Notice';
import { useObject, useRecord } from '../queries';
import { RecordForm } from '../records/RecordForm';

function NotFound({ title, message }: { title: string; message: string }) {
  return (
    <>
      <title>{`${title} · Kaashi`}</title>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      <Typography sx={{ mb: 2 }}>{message}</Typography>
      <Link component={RouterLink} to="/objects">
        Go to the objects
      </Link>
    </>
  );
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function RecordPage() {
  const { object: name = '', id } = useParams();
  const object = useObject(name);
  const record = useRecord(name, id ?? '', id !== undefined);

  if (object.isPending || (id !== undefined && record.isPending)) {
    return <CircularProgress aria-label="Loading" />;
  }
  if (object.isError) {
    const notFound =
      object.error instanceof ApiError && object.error.is(PROBLEM_TYPES.unknownObject);
    return notFound ? (
      <NotFound title="Object not found" message={`There is no object named "${name}".`} />
    ) : (
      <NotFound title="Could not load the object" message={object.error.message} />
    );
  }
  if (id !== undefined && record.isError) {
    const notFound =
      record.error instanceof ApiError && record.error.is(PROBLEM_TYPES.recordNotFound);
    return notFound ? (
      <NotFound
        title="Record not found"
        message={`There is no ${object.data.label} record with id "${id}".`}
      />
    ) : (
      <NotFound title="Could not load the record" message={record.error.message} />
    );
  }

  return <RecordContent schema={object.data} record={id === undefined ? undefined : record.data} />;
}

function RecordContent({
  schema,
  record,
}: {
  schema: ObjectSchema;
  record: DataRecord | undefined;
}) {
  const title = record ? `Edit ${schema.label}` : `New ${schema.label}`;
  return (
    <>
      <title>{`${title} · Kaashi`}</title>
      <Link
        component={RouterLink}
        to={`/objects/${schema.name}`}
        sx={{ display: 'inline-block', mb: 2 }}
      >
        {schema.label}
      </Link>
      <Typography variant="h4" component="h1">
        {title}
      </Typography>
      {record && (
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Created {formatTime(record.created_at)} · Last saved {formatTime(record.updated_at)}
        </Typography>
      )}
      <Notice />
      {/* A new form for every record, so the inputs start from its values. */}
      <RecordForm key={record?.id ?? 'new'} schema={schema} {...(record ? { record } : {})} />
    </>
  );
}
