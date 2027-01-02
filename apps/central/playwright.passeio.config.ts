import { defineConfig, devices } from '@playwright/test';
import { PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const MINUTOS_PARA_SUBIR_O_SERVIDOR = 3;
const MINUTOS_PARA_CONSTRUIR_O_PWA = 6;
const MILISEGUNDOS_POR_MINUTO = 60_000;

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error('O passeio precisa de ' + nome + ' do Supabase local.');
  }
  return valor;
}

const AMBIENTE_DO_PASSEIO = {
  VITE_SUPABASE_URL: exigir('API_URL'),
  VITE_SUPABASE_ANON_KEY: exigir('ANON_KEY'),
  VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/',
  VITE_FLAG_NUCLEO: 'ligada',
  VITE_FLAG_CENTRAL_COMPLETA: 'ligada',
  VITE_FLAG_BLOCO_CAMPO: 'ligada',
};

export default defineConfig({
  testDir: './tests/passeio',
  reporter: 'list',
  workers: 1,
  timeout: 15 * MILISEGUNDOS_POR_MINUTO,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`,
  },
  webServer: [
    {
      command: 'pnpm --filter @central/app dev',
      port: PORTA_DE_DESENVOLVIMENTO,
      reuseExistingServer: false,
      env: AMBIENTE_DO_PASSEIO,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISEGUNDOS_POR_MINUTO,
    },
    {
      command: 'pnpm --filter @central/app build && pnpm --filter @central/app preview',
      port: PORTA_DA_PREVIA,
      reuseExistingServer: false,
      env: AMBIENTE_DO_PASSEIO,
      timeout: MINUTOS_PARA_CONSTRUIR_O_PWA * MILISEGUNDOS_POR_MINUTO,
    },
  ],
});
