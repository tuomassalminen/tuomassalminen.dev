import { defineConfig, devices } from '@playwright/test';

const url = 'http://localhost:8788';

export default defineConfig({
  testDir: 'tests',
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'iphone-webkit', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    name: 'built site with production headers',
    command: 'npm run preview',
    url,
    reuseExistingServer: !process.env.CI,
  },
});
