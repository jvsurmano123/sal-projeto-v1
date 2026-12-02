import { describe, expect, it } from 'vitest';
import { criarTabelaDeUaDeReferencia } from './categoriaAnimal.ts';

const UA_DE_REFERENCIA_DA_VERSAO_1 = {
  bezerro_mamando: 0.25,
  bezerra_mamando: 0.25,
  bezerro_desmamado: 0.45,
  bezerra_desmamada: 0.45,
  garrote: 0.7,
  tourinho: 0.75,
  novilha: 0.65,
  boi_magro: 0.95,
  novilha_erada: 0.8,
  boi_terminacao: 1.15,
  vaca_solteira: 1,
  vaca_prenhe: 1.05,
  vaca_com_cria: 1,
  primipara: 0.95,
  vaca_descarte: 1,
  touro: 1.6,
  touro_descarte: 1.6,
  rufiao: 1.1,
};

describe('D-906 · D-140 · TabelaDeUaDeReferencia por categoria animal', () => {
  it('aceita as 18 categorias da versão 1 com a UA de referência', () => {
    expect(criarTabelaDeUaDeReferencia(UA_DE_REFERENCIA_DA_VERSAO_1)).toEqual({
      ok: true,
      valor: UA_DE_REFERENCIA_DA_VERSAO_1,
    });
  });

  it.each<[string, keyof typeof UA_DE_REFERENCIA_DA_VERSAO_1, number]>([
    ['zero, que daria lote sem UA', 'garrote', 0],
    ['negativa', 'novilha', -0.65],
    ['NaN', 'touro', Number.NaN],
    ['infinita', 'rufiao', Number.POSITIVE_INFINITY],
  ])('recusa UA de referência %s', (_caso, categoria, informado) => {
    expect(criarTabelaDeUaDeReferencia({ ...UA_DE_REFERENCIA_DA_VERSAO_1, [categoria]: informado })).toEqual({
      ok: false,
      erro: { codigo: 'ua_de_referencia_invalida', categoria, informado },
    });
  });
});
