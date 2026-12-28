// Shown for any address that matches no page.

import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router';

export function NotFoundPage() {
  return (
    <>
      <title>Page not found · Kaashi</title>
      <Typography variant="h4" component="h1" gutterBottom>
        Page not found
      </Typography>
      <Typography sx={{ mb: 2 }}>There is no page at this address.</Typography>
      <Link component={RouterLink} to="/objects">
        Go to the objects
      </Link>
    </>
  );
}
