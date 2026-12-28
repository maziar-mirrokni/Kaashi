// End-to-end tests (ADR-0060): Chromium against the built app, started by
// e2e/serve.mjs on a fresh database. Run with npm run test:e2e.

import { defineConfig, devices } from '@playwright/test';

const port = 3100;
const ci = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'e2e',
  // One server and database for all tests; each test uses objects of its own.
  workers: 1,
  forbidOnly: ci,
  reporter: ci ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node e2e/serve.mjs',
    url: `http://127.0.0.1:${port}/api/health`,
    env: { PORT: String(port) },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
