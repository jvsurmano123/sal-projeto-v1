import { defineConfig } from 'vitest/config';
import { TESTES_DE_INTEGRACAO } from './vitest.config';

const SEGUNDOS_POR_TESTE = 30;
const MILISSEGUNDOS_POR_SEGUNDO = 1000;

export default defineConfig({
  test: {
    environment: 'node',
    include: [TESTES_DE_INTEGRACAO],
    fileParallelism: false,
    testTimeout: SEGUNDOS_POR_TESTE * MILISSEGUNDOS_POR_SEGUNDO,
    hookTimeout: SEGUNDOS_POR_TESTE * MILISSEGUNDOS_POR_SEGUNDO,
  },
});
