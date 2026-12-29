import { defineConfig, devices } from '@playwright/test'

const PORT = 8799
const STATE = '.wrangler/e2e'

export default defineConfig({
  testDir: 'e2e',
  // Tests share a server but no groups or emails, so they can run side by side.
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  webServer: {
    // An empty RESEND_API_KEY overrides .dev.vars, so tests can never send real mail.
    command: [
      `rm -rf ${STATE}`,
      `npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`,
      `npx wrangler pages dev --port ${PORT} --persist-to ${STATE} --binding AUTH_SECRET=e2e-secret-e2e-secret-e2e-secret-e2e APP_BASE_URL=http://localhost:${PORT} RESEND_API_KEY= > e2e/server.log 2>&1`,
    ].join(' && '),
    url: `http://localhost:${PORT}/`,
    timeout: 120_000,
    reuseExistingServer: false,
  },
})
