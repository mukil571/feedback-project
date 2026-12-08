import { defineConfig, devices } from '@playwright/test';

const PORT = 5050;
// Use a pre-installed Chromium if one is provided (e.g. in sandboxed environments).
const executablePath = process.env.PW_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    launchOptions: { executablePath },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Express serves the built client (run `npm run build` first) and the API, with the mock AI.
    command: 'node server/src/index.js',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      MONGODB_URI: process.env.MONGODB_URI || 'memory',
      GEMINI_MOCK: 'true',
      JWT_SECRET: 'e2e-secret',
      AUTH_RATE_LIMIT: '1000',
      CLIENT_URL: `http://localhost:${PORT}`,
    },
  },
});
