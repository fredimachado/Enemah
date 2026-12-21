import { defineConfig, devices } from '@playwright/test';

/**
 * The web end-to-end tests (`npm run test:web`): the web build, which the script
 * builds first, in Chromium, with the browser's layout, input and Web Audio.
 * Install the browser once with `npx playwright install chromium`.
 */
export default defineConfig({
  testDir: './e2e/web',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4174',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node scripts/serve.ts 4174',
    url: 'http://localhost:4174/',
    reuseExistingServer: !process.env['CI'],
  },
});
