import { defineConfig, devices } from '@playwright/test';

const PORT = 4100;
/** Set to run the suite against a deployed app instead of a local server. */
const REMOTE_URL = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: './tests',
  // Tests share one backend; each test creates its own student, but run them
  // one at a time to keep admin edits and timing deterministic.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : 'list',
  outputDir: 'test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: REMOTE_URL ?? `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // The assignment stresses mobile, so the whole suite runs on a phone.
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
  ],
  // Builds the client, then runs the production server that serves it.
  webServer: REMOTE_URL
    ? undefined
    : {
        command: 'npm run build -w @mot/client && npx tsx e2e/stack.ts',
        cwd: '..',
        url: `http://localhost:${PORT}/api/health`,
        env: { E2E_API_PORT: String(PORT) },
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
      },
});
