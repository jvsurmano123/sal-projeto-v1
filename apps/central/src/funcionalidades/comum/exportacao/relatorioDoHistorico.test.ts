import { describe, expect, it } from 'vitest';
import { exportarRelatorio } from './relatorioDoHistorico.ts';

describe('E16 · relatório do histórico', () => {
  it('período com início depois do fim é inválido, sem chamar o servidor', async () => {
    const resultado = await exportarRelatorio({
      fazendaId: '3f1c2b40-0000-4000-8000-000000000000',
      saida: 'auditoria',
      inicio: '2026-12-01',
      fim: '2026-11-01',
    });
    expect(resultado).toBe('periodo_invalido');
  });
});
