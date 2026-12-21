import { defineConfig } from '@playwright/test';
import passeio from './playwright.passeio.config';

export default defineConfig(passeio, {
  testMatch: ['**/despesaAteOExtrato.spec.ts', '**/qa706*.prova.ts'],
  outputDir: './test-results-qa706',
  retries: 0,
});
