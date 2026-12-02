import { describe, expect, it } from 'vitest';
import { cabecasDeTeste, pesoMedioDeTeste, tabelaDeUaDeReferenciaDeTeste } from '../testes/index.ts';
import type { CategoriaDoLote } from './categoriaAnimal.ts';
import type { LinhaDaComposicao } from './composicaoDoLote.ts';
import type { PesoMedio } from './pesoMedio.ts';
import { uaDoLote } from './uaDoLote.ts';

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

function pesado(quilos: number): PesoMedio {
  return pesoMedioDeTeste(quilos, 'pesagem');
}

describe('D-140 · uaDoLote com pesagem usa o peso ÷ 450', () => {
  it('20 bois de 450 kg pesados = 20 UA, origem pesagem', () => {
    expect(uaDoLote([comPeso('boi_terminacao', 20, pesado(450))], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 20,
      origem: 'pesagem',
      avisos: [],
    });
  });

  it('com pesagem a UA da tabela não entra: 100 garrotes de 360 kg = 80 UA, não 70', () => {
    expect(uaDoLote([comPeso('garrote', 100, pesado(360))], UA_DA_VERSAO_1)).toMatchObject({
      unidadesAnimais: 80,
      origem: 'pesagem',
    });
  });

  it('D-043 · peso estimado informado dá UA estimada', () => {
    expect(uaDoLote([comPeso('garrote', 100, pesoMedioDeTeste(360, 'estimado'))], UA_DA_VERSAO_1)).toMatchObject({
      unidadesAnimais: 80,
      origem: 'estimado',
    });
  });
});

describe('D-906 · D-043 · uaDoLote sem pesagem usa a UA de referência da categoria, marcada estimada', () => {
  it('100 garrotes sem peso = ≈ 70 UA estimadas', () => {
    expect(uaDoLote([semPesagem('garrote', 100)], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 70,
      origem: 'estimado',
      avisos: [],
    });
  });

  it('composição com linha pesada e linha sem peso soma as duas e sai estimada', () => {
    expect(uaDoLote([comPeso('garrote', 50, pesado(360)), semPesagem('novilha', 30)], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 59.5,
      origem: 'estimado',
      avisos: [],
    });
  });

  it('D-048 · usa a tabela recebida: garrote ajustado para 0,8 UA dá 80 UA', () => {
    const tabelaAjustada = tabelaDeUaDeReferenciaDeTeste({ ...UA_DA_VERSAO_1, garrote: 0.8 });

    expect(uaDoLote([semPesagem('garrote', 100)], tabelaAjustada)).toMatchObject({
      unidadesAnimais: 80,
    });
  });

  it('lote sem linhas tem 0 UA', () => {
    expect(uaDoLote([], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 0,
      origem: 'pesagem',
      avisos: [],
    });
  });
});

describe('D-906 · categoria técnica a_revisar não tem UA de referência', () => {
  it('com peso entra na conta pelo peso e devolve o aviso com as cabeças a revisar', () => {
    expect(uaDoLote([comPeso('a_revisar', 10, pesado(450)), semPesagem('garrote', 100)], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 80,
      origem: 'estimado',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 10 }],
    });
  });

  it('com pesagem de verdade a UA continua de pesagem e o aviso aparece', () => {
    expect(uaDoLote([comPeso('a_revisar', 10, pesado(450))], UA_DA_VERSAO_1)).toEqual({
      situacao: 'com_base',
      unidadesAnimais: 10,
      origem: 'pesagem',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 10 }],
    });
  });

  it('ENG-031 · sem peso não há base: devolve sem_base com o aviso, nunca uma UA inventada', () => {
    expect(uaDoLote([semPesagem('a_revisar', 12), comPeso('garrote', 20, pesado(360))], UA_DA_VERSAO_1)).toEqual({
      situacao: 'sem_base',
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 12 }],
    });
  });

  it('várias linhas a_revisar somam as cabeças num aviso só', () => {
    expect(
      uaDoLote([comPeso('a_revisar', 10, pesado(300)), comPeso('a_revisar', 5, pesado(300))], UA_DA_VERSAO_1),
    ).toMatchObject({
      avisos: [{ codigo: 'categoria_a_revisar', cabecas: 15 }],
    });
  });
});
