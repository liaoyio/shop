import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  use: { baseURL: process.env.TEST_URL || 'http://localhost:3000', timezoneId: 'UTC', locale: 'en-CA', trace: 'retain-on-failure' },
  webServer: process.env.TEST_URL ? undefined : {
    command: 'pnpm preview --port 3000 --strictPort',
    url: 'http://localhost:3000/',
    reuseExistingServer: !process.env.CI,
    timeout: 90_000,
    stdout: 'ignore'
  },
  workers: 2,
  timeout: 60_000,
  expect: { timeout: 12_000 }
})
