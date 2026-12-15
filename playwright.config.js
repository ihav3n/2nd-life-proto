import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4185';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run preview -- --port 4185',
    url: baseURL,
  },
});
