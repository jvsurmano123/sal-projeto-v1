import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    // Os testes NUNCA falam com o Supabase real: valores fictícios, independentes de .env.
    env: {
      VITE_SUPABASE_URL: 'https://teste.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'chave-anon-de-teste',
    },
    environment: 'jsdom',
    setupFiles: ['./src/__tests__/setup.ts'],
    include: ['src/__tests__/**/*.test.ts', 'src/__tests__/**/*.test.tsx'],
    css: false,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      // Piso ~5 pontos abaixo do medido (stmts 67,1 / branches 59,7 / funcs 69,5 / lines 69,4).
      thresholds: { statements: 62, branches: 54, functions: 64, lines: 64 },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
