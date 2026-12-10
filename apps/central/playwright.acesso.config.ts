import { defineConfig, devices } from '@playwright/test';
import { PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const MINUTOS_PARA_SUBIR_O_SERVIDOR = 3;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error('O e2e de acesso precisa de ' + nome + ' do Supabase local. Veja apps/central/README.md.');
  }
  return valor;
}

export default defineConfig({
  testDir: './tests/acesso',
  reporter: 'list',
  workers: 1,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm --filter @central/app dev',
    port: PORTA_DE_DESENVOLVIMENTO,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: exigir('API_URL'),
      VITE_SUPABASE_ANON_KEY: exigir('ANON_KEY'),
      VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/',
    },
    timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
  },
});
