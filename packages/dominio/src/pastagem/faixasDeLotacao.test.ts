import { describe, expect, it } from 'vitest';
import { criarFaixasDeLotacao } from './faixasDeLotacao.ts';

describe('D-912 · FaixasDeLotacao: limite do verde e do amarelo na relação carga:suporte', () => {
  it('aceita as faixas da planilha: verde até 1,00 e amarelo até 1,10', () => {
    expect(criarFaixasDeLotacao({ limiteDoVerde: 1, limiteDoAmarelo: 1.1 })).toEqual({
      ok: true,
      valor: { limiteDoVerde: 1, limiteDoAmarelo: 1.1 },
    });
  });

  it.each([
    ['menor que o do verde', 0.95],
    ['igual ao do verde', 1],
  ])('recusa limite do amarelo %s', (_caso, limiteDoAmarelo) => {
    expect(criarFaixasDeLotacao({ limiteDoVerde: 1, limiteDoAmarelo })).toEqual({
      ok: false,
      erro: { codigo: 'faixas_de_lotacao_invalidas', limiteDoVerde: 1, limiteDoAmarelo },
    });
  });

  it.each([
    ['zero', 0],
    ['negativo', -1],
    ['NaN', Number.NaN],
  ])('recusa limite do verde %s', (_caso, limiteDoVerde) => {
    expect(criarFaixasDeLotacao({ limiteDoVerde, limiteDoAmarelo: 1.1 })).toEqual({
      ok: false,
      erro: { codigo: 'faixas_de_lotacao_invalidas', limiteDoVerde, limiteDoAmarelo: 1.1 },
    });
  });

  it('recusa limite do amarelo infinito', () => {
    expect(criarFaixasDeLotacao({ limiteDoVerde: 1, limiteDoAmarelo: Number.POSITIVE_INFINITY }).ok).toBe(false);
  });
});
