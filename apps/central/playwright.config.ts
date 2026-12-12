import { defineConfig, devices } from '@playwright/test';
import { PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const MINUTOS_PARA_SUBIR_O_SERVIDOR = 3;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

const AMBIENTE_SEM_BANCO = {
  VITE_SUPABASE_URL: 'http://127.0.0.1:9',
  VITE_SUPABASE_ANON_KEY: 'chave-publica-ficticia',
  VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/',
};

export default defineConfig({
  testDir: './tests',
  testIgnore: ['acesso/**', 'nucleo/**', 'passeio/**', 'campo/**', 'campo-grande/**', 'push/**'],
  reporter: 'list',
  workers: 1,
  use: { ...devices['Desktop Chrome'] },
  webServer: [
    {
      command: 'pnpm --filter @central/app dev',
      port: PORTA_DE_DESENVOLVIMENTO,
      reuseExistingServer: false,
      env: AMBIENTE_SEM_BANCO,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
    },
    {
      command: 'pnpm --filter @central/app build && pnpm --filter @central/app preview',
      port: PORTA_DA_PREVIA,
      reuseExistingServer: false,
      env: AMBIENTE_SEM_BANCO,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
    },
  ],
});
