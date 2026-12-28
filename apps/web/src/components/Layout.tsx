// The frame around every page: a skip link, the header with navigation and
// the API status, and the main area where the page renders.

import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Link from '@mui/material/Link';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import { NavLink, Outlet, Link as RouterLink } from 'react-router';
import { useHealth } from '../queries';

function ApiStatus() {
  const health = useHealth();
  const text = health.isPending ? 'Checking…' : health.isSuccess ? 'Connected' : 'Not reachable';
  return (
    <Typography variant="body2" sx={{ ml: 'auto' }}>
      API: <span role="status">{text}</span>
    </Typography>
  );
}

export function Layout() {
  return (
    <>
      <Link
        href="#main"
        sx={{
          position: 'absolute',
          left: 8,
          top: -48,
          zIndex: 'tooltip',
          p: 1,
          bgcolor: 'background.paper',
          '&:focus': { top: 8 },
        }}
      >
        Skip to main content
      </Link>
      <AppBar position="static" component="header">
        <Toolbar sx={{ gap: 2 }}>
          <Typography
            variant="h6"
            component={RouterLink}
            to="/"
            sx={{ color: 'inherit', textDecoration: 'none' }}
          >
            Kaashi
          </Typography>
          <Box component="nav" aria-label="Main">
            <Button
              component={NavLink}
              to="/objects"
              color="inherit"
              sx={{ '&.active': { textDecoration: 'underline', textUnderlineOffset: '0.3em' } }}
            >
              Objects
            </Button>
          </Box>
          <ApiStatus />
        </Toolbar>
      </AppBar>
      <Container
        component="main"
        id="main"
        tabIndex={-1}
        maxWidth="md"
        sx={{ py: 4, outline: 'none' }}
      >
        <Outlet />
      </Container>
    </>
  );
}
