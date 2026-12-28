// Lists every object, with a link to each one and to the new object form.

import AddOutlined from '@mui/icons-material/AddOutlined';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';
import { Notice } from '../components/Notice';
import { useObjects } from '../queries';

export function ObjectsPage() {
  const objects = useObjects();

  return (
    <>
      <title>Objects · Kaashi</title>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h4" component="h1">
          Objects
        </Typography>
        <Button
          component={RouterLink}
          to="/objects/new"
          variant="contained"
          startIcon={<AddOutlined />}
        >
          New object
        </Button>
      </Stack>
      <Notice />

      {objects.isPending ? (
        <CircularProgress aria-label="Loading objects" />
      ) : objects.isError ? (
        <Alert severity="error">Could not load the objects: {objects.error.message}</Alert>
      ) : objects.data.length === 0 ? (
        <Typography>No objects yet. Create one to get started.</Typography>
      ) : (
        <TableContainer>
          <Table aria-label="Objects">
            <TableHead>
              <TableRow>
                <TableCell>Label</TableCell>
                <TableCell>Name</TableCell>
                <TableCell align="right">Fields</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {objects.data.map((object) => (
                <TableRow key={object.name}>
                  <TableCell>
                    <Link component={RouterLink} to={`/objects/${object.name}`}>
                      {object.label}
                    </Link>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{object.name}</TableCell>
                  <TableCell align="right">{object.fields.length}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
}
