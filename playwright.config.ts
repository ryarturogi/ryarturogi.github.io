import { defineConfig, devices } from '@playwright/test';

const port = 4391;
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  timeout: 30_000,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  use: { baseURL: `http://localhost:${port}`, ...(process.env['CI'] ? {} : { channel: 'chrome' }) },
  webServer: { command: `npx astro preview --ignore-lock --port ${port}`, port, reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(process.env['CI'] ? {} : { channel: 'chrome' }) } },
    { name: 'phone', use: { ...devices['Pixel 7'], ...(process.env['CI'] ? {} : { channel: 'chrome' }) } },
  ],
});
