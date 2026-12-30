import { defineConfig, devices } from '@playwright/test';

/**
 * Exploratory device emulation (Phase 7). Not part of `npm run test:e2e`: it needs WebKit
 * (`npx playwright install webkit`). Run with `npm run test:devices`.
 */
export default defineConfig({
  testDir: 'tests/devices',
  use: { baseURL: 'http://localhost:4173' },
  webServer: {
    command:
      'npx tsc -b && npx vite build --mode e2e && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'iPhone 15 (WebKit)', use: { ...devices['iPhone 15'] } },
    { name: 'iPad Pro 11 (WebKit)', use: { ...devices['iPad Pro 11'] } },
    { name: 'Pixel 7 (Chrome)', use: { ...devices['Pixel 7'] } },
    { name: 'Desktop Chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'Desktop Safari (WebKit)', use: { ...devices['Desktop Safari'] } },
  ],
});
