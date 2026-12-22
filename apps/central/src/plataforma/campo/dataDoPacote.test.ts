import { esquemaDoPacoteDoCampo } from '@central/contratos';
import { pacoteDoCampoDeTeste } from '@central/dominio/testes';
import { describe, expect, it } from 'vitest';

const comData = (geradoEm: string) => esquemaDoPacoteDoCampo.safeParse({ ...pacoteDoCampoDeTeste(), geradoEm });

describe('SAA-249 · data em que o servidor gerou o pacote', () => {
  it('aceita o formato que o servidor grava', () => {
    const lido = comData('2026-12-03T10:00:00.123Z');
    expect(lido.error?.issues ?? []).toEqual([]);
  });

  it.each(['', 'ontem', '2026-13-45T10:00:00.000Z', '2026-12-03'])('recusa %j', (geradoEm) => {
    expect(comData(geradoEm).error?.issues.map(({ path }) => path)).toEqual([['geradoEm']]);
  });
});
