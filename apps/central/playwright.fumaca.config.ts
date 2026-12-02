import { defineConfig, devices } from '@playwright/test';
import { lerConfiguracaoDaFumaca } from './fumaca/configuracao';

const configuracao = lerConfiguracaoDaFumaca(process.env);

export default defineConfig({
  testDir: './fumaca',
  testMatch: '*.spec.ts',
  reporter: 'list',
  workers: 1,
  retries: 0,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: configuracao.endereco,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
});
