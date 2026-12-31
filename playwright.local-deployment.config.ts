import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e/shell',
  testMatch: 'local-deployment.spec.ts',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'] },
});
