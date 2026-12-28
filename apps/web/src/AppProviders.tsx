// The providers every page needs: the theme and the API cache. Tests wrap
// pages in the same providers.

import CssBaseline from '@mui/material/CssBaseline';
import { createTheme, ThemeProvider } from '@mui/material/styles';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

// Light and dark colours, following the system setting. In dark mode, MUI's
// white text on its red buttons has a contrast of 3.7:1, below WCAG AA's
// 4.5:1, so those buttons use black text (5.4:1).
const theme = createTheme({
  cssVariables: true,
  colorSchemes: {
    light: true,
    dark: { palette: { error: { main: '#f44336', contrastText: '#000' } } },
  },
});

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchOnWindowFocus: false },
    },
  });
}

export function AppProviders({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
}
