import react from '@vitejs/plugin-react';
import { configDefaults, defineConfig } from 'vitest/config';

export const TESTES_DE_INTEGRACAO = 'src/**/*.integracao.test.ts';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    testTimeout: 60_000,
    setupFiles: ['./prepararTestes.ts'],
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'fumaca/**/*.test.ts', '*.test.ts'],
    exclude: [...configDefaults.exclude, TESTES_DE_INTEGRACAO],
  },
});
