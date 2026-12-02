import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, pesoMedioDeTeste, tabelaDeUaDeReferenciaDeTeste } from '../testes/index.ts';
import type { CategoriaDoLote } from './categoriaAnimal.ts';
import type { LinhaDaComposicao } from './composicaoDoLote.ts';
import { gadoDoLote } from './gadoDoLote.ts';
import type { PesoMedio } from './pesoMedio.ts';

const UA_DA_VERSAO_1 = tabelaDeUaDeReferenciaDeTeste({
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
});

function semPesagem(categoria: CategoriaDoLote, cabecas: number): LinhaDaComposicao {
  return { categoria, cabecas: cabecasDeTeste(cabecas) };
}

function comPeso(categoria: CategoriaDoLote, cabecas: number, pesoMedio: PesoMedio): LinhaDaComposicao {
  return { categoria, cabecas: cabecasDeTeste(cabecas), pesoMedio };
}

describe('D-140 · D-043 · gadoDoLote: cabeças e peso médio do lote para a carga do pasto', () => {
  it('lote pesado: 126 garrotes de 325 kg entram com o peso da pesagem', () => {
    expect(gadoDoLote([comPeso('garrote', 126, pesoMedioDeTeste(325, 'pesagem'))], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_peso',
      gado: { cabecas: 126, pesoMedio: { quilos: 325, origem: 'pesagem' } },
    });
  });

  it('linhas com pesos diferentes dão o peso médio ponderado pelas cabeças', () => {
    const gado = gadoDoLote(
      [
        comPeso('garrote', 100, pesoMedioDeTeste(300, 'pesagem')),
        comPeso('tourinho', 50, pesoMedioDeTeste(360, 'pesagem')),
      ],
      UA_DA_VERSAO_1,
    );

    expect(gado.situacao === 'com_peso' && gado.gado.cabecas).toBe(150);
    expect(gado.situacao === 'com_peso' && gado.gado.pesoMedio.quilos).toBeCloseTo(320, 9);
  });

  it('D-906 · linha sem pesagem usa a UA de referência × 450 kg e deixa o lote "≈ estimado"', () => {
    const gado = gadoDoLote([semPesagem('garrote', 100)], UA_DA_VERSAO_1);

    expect(gado.situacao === 'com_peso' && gado.gado.pesoMedio.quilos).toBeCloseTo(315, 9);
    expect(gado.situacao === 'com_peso' && gado.gado.pesoMedio.origem).toBe('estimado');
  });

  it('ENG-031 · categoria a revisar sem peso não tem base: o lote fica sem peso, com as cabeças', () => {
    expect(gadoDoLote([semPesagem('a_revisar', 12), semPesagem('garrote', 20)], UA_DA_VERSAO_1)).toEqual({
      situacao: 'sem_peso',
      cabecas: 32,
    });
  });

  it('lote sem cabeças não entra na carga', () => {
    expect(gadoDoLote([], UA_DA_VERSAO_1)).toEqual({ situacao: 'sem_cabecas' });
  });
});
