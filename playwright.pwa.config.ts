import { defineConfig, devices } from '@playwright/test';

/**
 * Config só do teste e2e de atualização do PWA (gera o build e sobe o próprio servidor).
 * Rodar: npx playwright test -c playwright.pwa.config.ts
 */
export default defineConfig({
  testDir: './tests/e2e-pwa',
  timeout: 240_000,
  workers: 1,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Permite usar um Chromium já instalado (ex.: PW_CHROMIUM=/caminho/do/chrome)
        launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
      },
    },
  ],
});
