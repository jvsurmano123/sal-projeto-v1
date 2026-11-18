/**
 * Garante que `window.addEventListener/removeEventListener/dispatchEvent` são os
 * REAIS. Hoje o `setup.ts` ainda os troca por mocks (o PR de remoção dos stubs
 * #89 tira isso); este helper só age enquanto eles forem mocks, então os testes
 * passam antes e depois desse PR, sem depender da ordem de merge.
 */
import { vi } from 'vitest';

export function garantirEventosReais(): void {
  const alvo = new EventTarget();
  for (const nome of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const) {
    if (vi.isMockFunction(window[nome])) {
      vi.stubGlobal(nome, alvo[nome].bind(alvo));
    }
  }
}
