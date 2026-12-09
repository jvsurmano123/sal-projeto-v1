import { defineConfig, devices } from '@playwright/test';
import { PORTA_DA_PREVIA, PORTA_DE_DESENVOLVIMENTO } from './vite.config';

const MINUTOS_PARA_SUBIR_O_SERVIDOR = 3;
const MINUTOS_PARA_CONSTRUIR_O_PWA = 6;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error(
      'A medição da fazenda grande precisa de ' + nome + ' do Supabase local. Veja apps/central/README.md.',
    );
  }
  return valor;
}

const AMBIENTE_DO_CAMPO = {
  VITE_SUPABASE_URL: exigir('API_URL'),
  VITE_SUPABASE_ANON_KEY: exigir('ANON_KEY'),
  VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/',
  VITE_FLAG_BLOCO_CAMPO: 'ligada',
};

export default defineConfig({
  testDir: './tests/campo-grande',
  timeout: 1_200_000,
  reporter: 'list',
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 30_000 },
  use: {
    ...devices['Pixel 7'],
    baseURL: `http://localhost:${String(PORTA_DE_DESENVOLVIMENTO)}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  webServer: [
    {
      command: 'pnpm --filter @central/app dev',
      port: PORTA_DE_DESENVOLVIMENTO,
      reuseExistingServer: false,
      env: AMBIENTE_DO_CAMPO,
      timeout: MINUTOS_PARA_SUBIR_O_SERVIDOR * MILISSEGUNDOS_POR_MINUTO,
    },
    {
      command: 'pnpm --filter @central/app build && pnpm --filter @central/app preview',
      port: PORTA_DA_PREVIA,
      reuseExistingServer: false,
      env: AMBIENTE_DO_CAMPO,
      timeout: MINUTOS_PARA_CONSTRUIR_O_PWA * MILISSEGUNDOS_POR_MINUTO,
    },
  ],
});
