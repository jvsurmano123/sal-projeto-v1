import { describe, expect, it } from 'vitest';
import { criarTamanhoMaximoDeLote } from './tamanhoMaximoDeLote.ts';

const TABELA_DA_SPEC_0005 = {
  bezerros: 240,
  garrotes: 120,
  engorda: 80,
  bezerras: 360,
  novilhas_vacas: 180,
};

describe('D-918 · spec 0005 (4.4) · TamanhoMaximoDeLote por classe', () => {
  it('aceita a tabela da planilha: bezerros 240, garrotes 120, engorda 80, bezerras 360, novilhas/vacas 180', () => {
    expect(criarTamanhoMaximoDeLote(TABELA_DA_SPEC_0005)).toEqual({ ok: true, valor: TABELA_DA_SPEC_0005 });
  });

  it.each<[string, keyof typeof TABELA_DA_SPEC_0005, number]>([
    ['zero cabeças, que reprovaria todo lote', 'engorda', 0],
    ['negativo', 'bezerros', -1],
    ['fracionado', 'garrotes', 120.5],
    ['NaN', 'novilhas_vacas', Number.NaN],
  ])('recusa limite %s', (_caso, classe, informado) => {
    expect(criarTamanhoMaximoDeLote({ ...TABELA_DA_SPEC_0005, [classe]: informado })).toEqual({
      ok: false,
      erro: { codigo: 'tamanho_maximo_de_lote_invalido', classe, informado },
    });
  });
});
