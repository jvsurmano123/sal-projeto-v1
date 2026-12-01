import { defineConfig, devices } from '@playwright/test';
import { PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const MINUTOS_PARA_SUBIR_O_SERVIDOR = 3;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  workers: 1,
  use: { ...devices['Desktop Chrome'] },
  webServer: [
    {
      command: 'pnpm --filter @central/app dev',
      port: PORTA_DE_DESENVOLVIMENTO,
      reuseExistingServer: false,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
    },
    {
      command: 'pnpm --filter @central/app build && pnpm --filter @central/app preview',
      port: PORTA_DA_PREVIA,
      reuseExistingServer: false,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
    },
  ],
});
