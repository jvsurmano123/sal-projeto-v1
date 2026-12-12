import { generateKeyPairSync } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';
import { PORTA_DA_PREVIA } from './vite.config';

const MINUTOS_PARA_CONSTRUIR_O_PWA = 6;
const MILISSEGUNDOS_POR_MINUTO = 60_000;

function exigir(nome: string): string {
  const valor = process.env[nome];
  if (valor === undefined || valor === '') {
    throw new Error('O e2e do push precisa de ' + nome + ' do Supabase local. Veja apps/central/README.md.');
  }
  return valor;
}

function chavePublicaDescartavel(): string {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return der.subarray(der.length - 65).toString('base64url');
}

export default defineConfig({
  testDir: './tests/push',
  timeout: 5 * MILISSEGUNDOS_POR_MINUTO,
  reporter: 'list',
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 30_000 },
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${String(PORTA_DA_PREVIA)}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'pnpm --filter @central/app build && pnpm --filter @central/app preview',
    port: PORTA_DA_PREVIA,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: exigir('API_URL'),
      VITE_SUPABASE_ANON_KEY: exigir('ANON_KEY'),
      VITE_ENDERECO_DO_APP_ATUAL: 'http://localhost:5173/',
      VITE_FLAG_NUCLEO: 'ligada',
      VITE_FLAG_CENTRAL_COMPLETA: 'ligada',
      VITE_FLAG_BLOCO_CAMPO: 'ligada',
      VITE_PUSH_CHAVE_PUBLICA: chavePublicaDescartavel(),
    },
    timeout: MINUTOS_PARA_CONSTRUIR_O_PWA * MILISSEGUNDOS_POR_MINUTO,
  },
});
